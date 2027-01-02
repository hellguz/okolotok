import { Group, Mesh, Vector2, type ComputeNode, type Node, type Object3D, type PerspectiveCamera, type StorageBufferNode, type WebGPURenderer } from 'three/webgpu'
import { exp, float, floor, Fn, fract, hash, If, instancedArray, instanceIndex, max, mix, mod, select, sin, smoothstep, step, uniform, vec2, vec3, vec4 } from 'three/tsl'
import { config } from '../config'
import { createFallenLeafMaterial } from './create-fallen-leaf-material'
import { createLeafGeometry } from './create-leaf-geometry'
import { findBreeze } from './find-breeze'
import { findLeafPlace, type LeafGround } from './find-leaf-place'
import { pickLeafKind } from './pick-leaf-kind'
import { readLitter } from './read-litter'
import { readWater } from './read-water'

/** Metres per second: wind that moves the lightest leaf, how much more the heaviest needs, and how fast a dry and a wet one sinks */
const pace = { lift: 1.7, heavier: 3.2, sink: 0.95, wetSink: 2.6 }
/** Metres above the ground at which leaves come off the crowns */
const crown = { low: 3.5, high: 11 }
/** Seconds in which a leaf appears or goes, and metres around the walker where none does */
const change = { seconds: 0.6, away: 5 }
/** Metres above the ground below which a leaf rests */
const resting = 0.012
/** Metres of water that lift a leaf off the ground */
const floating = 0.008
/** First number of these leaves, so that none is a twin of a lying one */
const firstSeed = 900001

type List = StorageBufferNode<'vec4'>

/** What follows the numbers of config.litter. The lists hold, for every leaf: its place with yaw; its speed with tilt; its place in the picture before; kind and half length as whole and fraction, share of its full size, whether it goes, whether it was ever placed */
interface Made { lists: List[]; move: ComputeNode; leaves: Mesh }

/** Leaves in the wind around the walker: gusts lift, roll and whirl the dry ones, others come down from the crowns. The graphics chip moves them all, seen or not, so nothing changes when the walker turns */
export class FlyingLeaves {
  /** Holds the mesh of the leaves, which is another one after remake() */
  readonly mesh = new Group()
  private renderer: WebGPURenderer
  private ground: LeafGround
  private made: Made
  private viewer = uniform(new Vector2())
  private seconds = uniform(0)
  private clock = uniform(0)
  private turn = uniform(0, 'uint')

  constructor({ renderer, ground }: { renderer: WebGPURenderer; ground: LeafGround }) {
    this.renderer = renderer
    this.ground = ground
    this.made = this.build()
    this.mesh.add(this.made.leaves)
  }

  /** Makes the leaves again after config.litter has changed. prepare compiles what it is given beside the page; the leaves before stay until then */
  async remake(prepare: (made: Object3D) => Promise<void>) {
    const made = this.build()
    await this.renderer.compileComputeAsync(made.move)
    await prepare(made.leaves)
    const before = this.made
    this.made = made
    this.mesh.remove(before.leaves)
    this.mesh.add(made.leaves)
    for (const one of [before.move, ...before.lists.map(({ value }) => value), before.leaves.geometry, ...[before.leaves.material].flat()]) one.dispose()
  }

  private build(): Made {
    const { flying, reach } = config.litter
    const lists = [0, 1, 2, 3].map(() => instancedArray(flying, 'vec4'))
    const move = this.createMove(lists)().compute(flying)
    const { environment } = this.ground
    const { wetness, litterDecay, snowDepth } = environment.uniforms
    const [place, speed, before, trait] = lists.map((list) => list.element(instanceIndex))
    const away = place.xz.sub(this.viewer).abs()
    const shown = trait.y.mul(smoothstep(reach, reach * 0.85, max(away.x, away.y))).mul(float(1).sub(snowDepth.mul(35)).clamp())
    const pose = { kind: floor(trait.x), size: fract(trait.x).mul(shown), seed: instanceIndex.add(firstSeed), yaw: place.w, tilt: speed.w, flat: max(wetness.mul(0.9), litterDecay.mul(0.6)) }
    const leaves = new Mesh(createLeafGeometry(), createFallenLeafMaterial({ environment, pose, middle: place.xyz, middleBefore: before.xyz }))
    leaves.count = flying
    leaves.frustumCulled = false
    leaves.receiveShadow = true
    return { lists, move, leaves }
  }

  /** Call once per frame, before drawing */
  update({ camera, seconds }: { camera: PerspectiveCamera; seconds: number }) {
    const { litter } = this.ground.environment.uniforms
    this.mesh.visible = litter.value > 0
    if (!this.mesh.visible) return
    this.viewer.value.set(camera.position.x, camera.position.z)
    this.seconds.value = Math.min(seconds, 0.05)
    this.clock.value = (this.clock.value + seconds) % 3600
    this.turn.value = (this.turn.value + 1) % 100000
    this.renderer.compute(this.made.move)
  }

  private createMove(lists: List[]) {
    const { ground, viewer, seconds, clock } = this
    const { environment } = ground
    const { wetness, frost, litterDecay, snowCover, leaves, litter, wind, gusts } = environment.uniforms
    const { reach } = config.litter
    return Fn(() => {
      const [placeOut, speedOut, beforeOut, traitOut] = lists.map((list) => list.element(instanceIndex))
      const [place, speed, trait] = [placeOut.toVar(), speedOut.toVar(), traitOut.toVar()]
      const start = place.xyz.toVar()
      const [a, b, c, d] = [0, 1, 2, 3].map((i) => this.chance(i).toVar())
      const isNew = trait.w.equal(0).toVar()
      // leaves that fall behind the walker come back ahead
      const wrapped = mod(place.xz.sub(viewer).add(reach), reach * 2).sub(reach).add(viewer).toVar()
      const isMoved = wrapped.sub(place.xz).length().greaterThan(1).toVar()
      const isGone = trait.z.greaterThan(0).and(trait.y.lessThanEqual(0)).toVar()
      const isAnywhere = isNew.or(isGone).toVar()
      const spot = wrapped.toVar()
      If(isAnywhere, () => { spot.assign(viewer.add(vec2(a, b).sub(0.5).mul(reach * 2))) })
      const { density, under, distance, maple, small, hard, ground: bottom } = findLeafPlace({ ...ground, place: spot })
      const water = readWater({ environment, place: spot })
      const depth = water.depth.mul(hard).toVar()
      const floats = step(floating, depth).toVar()
      const level = bottom.add(depth.mul(floats)).toVar()
      const breeze = findBreeze({ environment, spot, clock })
      const toViewer = spot.sub(viewer).length().toVar()
      // wet leaves stick, frozen ones hold on to the ground and mush no longer flies
      const free = wetness.mul(1.4).oneMinus().clamp().mul(frost.oneMinus()).mul(snowCover.oneMinus()).mul(litterDecay.mul(-0.65).add(1)).toVar()
      const falls = litter.mul(leaves.max(0.25)).mul(litterDecay.oneMinus()).mul(smoothstep(0.35, 0.8, under)).mul(wind.mul(breeze.gust.mul(gusts).add(0.4)).mul(0.08).add(0.12).min(1)).toVar()

      If(isAnywhere.or(isMoved), () => {
        const { kind, size } = pickLeafKind({ seed: instanceIndex.add(firstSeed), maple, small })
        // some of those that went come down from a crown, the others lie where leaves lie
        const isFalling = isGone.and(c.lessThan(falls.mul(0.9))).toVar()
        const isLying = c.lessThan(density.mul(1.5)).and(isGone.not().or(toViewer.greaterThan(change.away)))
        const isThere = isFalling.or(isLying).toVar()
        place.assign(vec4(spot.x, level.add(select(isFalling, mix(float(crown.low), float(crown.high), d), float(0))), spot.y, a.mul(6.283)))
        speed.assign(vec4(0, 0, 0, d.sub(0.5).mul(0.5)))
        trait.assign(vec4(kind.add(size), select(isMoved.and(isThere), float(1), float(0)), select(isThere, float(0), float(1)), 1))
        start.assign(place.xyz)
      }).Else(() => {
        const height = place.y.sub(level).toVar()
        const weight = hash(instanceIndex.add(37)).mul(pace.heavier).add(pace.lift).toVar()
        If(height.lessThan(resting), () => {
          const pull = breeze.speed.mul(free).toVar()
          If(floats.greaterThan(0), () => {
            // water carries it and turns it slowly
            const eased = exp(seconds.mul(-1.5)).oneMinus()
            speed.assign(vec4(mix(speed.x, water.flow.x, eased), 0, mix(speed.z, water.flow.y, eased), mix(speed.w, float(0), eased)))
            place.w.addAssign(sin(clock.mul(0.3).add(instanceIndex.toFloat())).mul(0.25).mul(seconds))
          }).ElseIf(a.lessThan(smoothstep(weight, weight.add(3), pull).mul(9).mul(seconds)), () => {
            // a gust makes it hop
            speed.assign(vec4(breeze.velocity.x.mul(0.55), pull.mul(0.24).mul(b.add(0.35)).add(0.3), breeze.velocity.y.mul(0.55), speed.w))
          }).Else(() => {
            // it slides a little before it lies still
            const slides = smoothstep(weight.mul(0.8), weight.add(2), pull)
            const slid = mix(speed.xz.mul(exp(seconds.mul(-6))), breeze.velocity.mul(0.3), slides.mul(seconds.mul(5).min(1))).toVar()
            speed.assign(vec4(slid.x, 0, slid.y, mix(speed.w, sin(instanceIndex.toFloat()).mul(0.22), seconds.mul(7).min(1))))
          })
        }).Else(() => {
          const phase = clock.mul(hash(instanceIndex.add(71)).mul(3).add(3.2)).add(instanceIndex.toFloat()).toVar()
          const flutter = vec2(sin(phase), sin(phase.mul(0.83).add(1.7))).mul(0.55)
          // the wind is steadier and stronger higher up, and wet leaves drop
          const wish = breeze.velocity.mul(smoothstep(0, 6, height).mul(0.35).add(0.75)).add(flutter).toVar()
          const sink = breeze.updraft.mul(free).mul(smoothstep(5, 1, height)).sub(mix(float(pace.sink), float(pace.wetSink), wetness)).add(sin(phase.mul(2)).mul(0.35))
          const eased = exp(seconds.mul(-2.4)).oneMinus().toVar()
          speed.assign(vec4(mix(speed.x, wish.x, eased), mix(speed.y, sink, eased), mix(speed.z, wish.y, eased), sin(phase).mul(0.75).add(sin(phase.mul(0.37)).mul(0.5))))
          place.w.addAssign(seconds.mul(speed.xz.length().mul(0.9).add(0.8)).mul(select(hash(instanceIndex.add(73)).lessThan(0.5), float(1), float(-1))))
        })
        const next = place.xyz.add(speed.xyz.mul(seconds)).toVar()
        // walls, fences and trunks stop it
        const ahead = readLitter({ environment, place: next.xz }).distance
        If(height.lessThan(3).and(ahead.lessThan(0.3)).and(ahead.lessThan(distance)), () => {
          next.assign(vec3(place.x, next.y, place.z))
          speed.assign(vec4(speed.x.mul(-0.15), speed.y, speed.z.mul(-0.15), speed.w))
        })
        place.assign(vec4(next.x, max(next.y, level), next.z, place.w))
        // now and then a resting leaf far from the walker makes room for one that falls, and sooner where none should lie
        const isResting = height.lessThan(resting).and(speed.xz.length().lessThan(0.1).or(floats.greaterThan(0))).and(toViewer.greaterThan(change.away))
        If(isResting.and(b.lessThan(mix(float(0.05), falls.mul(0.05), step(0.08, density)).mul(seconds))), () => { trait.z.assign(1) })
        trait.y.assign(trait.y.add(select(trait.z.greaterThan(0), float(-1), float(1)).mul(seconds.div(change.seconds))).clamp())
      })
      beforeOut.assign(vec4(start, 0))
      placeOut.assign(place)
      speedOut.assign(speed)
      traitOut.assign(trait)
    })
  }

  /** A number of 0-1 that is new in every frame */
  private chance(i: number): Node<'float'> {
    return hash(instanceIndex.add(this.turn.mul(7919)).add(i * 1300021))
  }
}
