import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Vector2, type PerspectiveCamera, type TextureNode } from 'three/webgpu'
import { atan, attribute, cameraPosition, cross, float, Fn, getViewPosition, mix, mod, positionGeometry, positionView, round, screenUV, sin, smoothstep, step, uniform, uv, varyingProperty, vec2, vec3 } from 'three/tsl'
import { config } from '../config'
import { createRandom } from '../geometry/create-random'
import type { Environment } from '../environment/environment'
import type { Area } from '../world/area'
import { readHeight } from '../world/read-height'
import { findBreeze } from './find-breeze'
import type { LeafGround } from './find-leaf-place'
import { readFluff } from './read-fluff'
import { readLitter } from './read-litter'

/** Metres around the walker in which fluff flies, and above the ground */
const box = { reach: 13, height: 7 }
/** Seconds after which everything repeats; the tufts rise and sink by whole boxes in it, so nothing jumps then */
const period = 3600
/** Share of the tufts that roll along the ground */
const rolling = 0.35
/** Metres per second that still air drifts */
const idle = 0.12

interface FluffInput { environment: Environment; area: Area; heights: LeafGround['heights']; camera: PerspectiveCamera; depth: TextureNode }

/** Tufts of poplar fluff around the walker, slow and rising with the air, and others that gusts roll along the ground; drawn onto the finished picture like snowflakes, and not at all while there is none */
export class FluffInAir {
  readonly mesh: Mesh
  private input: Omit<FluffInput, 'depth'>
  /** Metres that the wind has blown the tufts */
  private drifted = uniform(new Vector2())
  private clock = uniform(0)

  constructor({ depth, ...input }: FluffInput) {
    this.input = input
    this.mesh = new Mesh(createTufts(), this.createMaterial(depth))
    this.mesh.frustumCulled = false
    this.mesh.visible = false
  }

  /** Call once per frame, before drawing */
  update(seconds: number) {
    const { fluff, wind, windDirection } = this.input.environment.uniforms
    this.mesh.visible = fluff.value > 0
    if (!this.mesh.visible) return
    const [x, z] = [Math.cos(windDirection.value) * seconds, Math.sin(windDirection.value) * seconds]
    const pace = wind.value * 0.6 + idle
    const around = box.reach * 2
    this.drifted.value.set((this.drifted.value.x + x * pace) % around, (this.drifted.value.y + z * pace) % around)
    this.clock.value = (this.clock.value + seconds) % period
  }

  /** Follows config.litter.fluff after it has changed */
  remake() {
    const before = this.mesh.geometry
    this.mesh.geometry = createTufts()
    before.dispose()
  }

  /** After the picture was put together anew; tufts hide behind the depth of the new one */
  readDepth(depth: TextureNode) {
    for (const material of [this.mesh.material].flat()) material.dispose()
    this.mesh.material = this.createMaterial(depth)
  }

  private createMaterial(depth: TextureNode) {
    const { environment, area, heights, camera } = this.input
    const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false })
    const { fluff, wetness, rain, daylight, lamps, sunDirection } = environment.uniforms
    const { clock } = this
    const seed = attribute<'vec4'>('seed', 'vec4')
    const shown = varyingProperty('float', 'fluffShown')
    const glow = varyingProperty('float', 'fluffGlow')
    material.positionNode = Fn(() => {
      const isRolling = step(seed.w, rolling).toVar()
      const phase = seed.w.mul(371).toVar()
      const sway = vec2(sin(clock.mul(round(seed.x.mul(300).add(200))).mul((Math.PI * 2) / period).add(phase)), sin(clock.mul(round(seed.z.mul(300).add(150))).mul((Math.PI * 2) / period).add(phase.mul(1.7)))).mul(isRolling.mul(-0.75).add(1)).mul(0.45)
      const start = seed.xz.mul(box.reach * 2).add(this.drifted).add(sway)
      const spot = mod(start.sub(cameraPosition.xz), float(box.reach * 2)).sub(box.reach).add(cameraPosition.xz).toVar()
      const breeze = findBreeze({ environment, spot, clock })
      // some rise and some sink, all of them slowly, and gusts lift them for a moment
      const climb = round(seed.x.mul(173).fract().mul(170).sub(60)).div(period)
      const share = seed.y.add(clock.mul(climb)).fract().toVar()
      const flying = share.mul(box.height).add(breeze.updraft.mul(0.25)).max(0.03)
      const hop = sin(clock.mul(7).add(phase)).abs().mul(0.07).mul(breeze.gust).add(0.012)
      const place = vec3(spot.x, readHeight({ map: heights, area, place: spot }).add(mix(flying, hop, isRolling)), spot.y).toVar()
      const offset = place.sub(cameraPosition).toVar()
      const distance = offset.length().toVar()
      const towards = offset.div(distance).toVar()
      const aside = cross(towards, vec3(0, 1, 0)).normalize().toVar()
      const upwards = cross(aside, towards)
      const width = seed.w.mul(97).fract().pow(2).mul(0.032).add(0.016)
      // thinner than a pixel would flicker, so far ones keep a least width and fade instead
      const drawn = width.max(distance.mul(0.0048)).toVar()
      const isThere = step(seed.z.mul(61).fract(), fluff.mul(readFluff({ environment, place: spot })))
      const isOutside = step(0.12, readLitter({ environment, place: spot }).distance)
      const airy = smoothstep(0, 0.06, share).mul(smoothstep(1, 0.8, share))
      const rolls = smoothstep(0.5, 2.2, breeze.speed).mul(breeze.gust)
      const dry = wetness.mul(1.6).add(rain.mul(8)).oneMinus().clamp()
      const edge = smoothstep(box.reach, box.reach * 0.75, distance).mul(smoothstep(0.35, 0.8, distance))
      const seen = isThere.mul(isOutside).mul(mix(airy, rolls, isRolling)).mul(dry).toVar()
      shown.assign(seen.mul(edge).mul(width.div(drawn).min(1).sqrt()))
      // never darker than the sky behind it; thin hairs send light on, so a low sun behind them makes them shine
      const low = smoothstep(0.6, 0.12, sunDirection.y).mul(smoothstep(-0.03, 0.04, sunDirection.y))
      glow.assign(towards.dot(vec3(sunDirection)).max(0).pow(5).mul(low.mul(0.75).add(0.25)))
      const corner = aside.mul(positionGeometry.x).add(upwards.mul(positionGeometry.y)).mul(drawn).mul(step(0.001, seen))
      return place.add(corner)
    })()
    const at = uv().sub(0.5).mul(2)
    const number = seed.w.mul(53)
    // a soft round tuft of uneven outline
    const turn = atan(at.y, at.x)
    const hairs = sin(turn.mul(5).add(number)).mul(sin(turn.mul(3).sub(number.mul(1.3)))).mul(0.1).add(0.9)
    const body = smoothstep(1, 0, at.length().div(hairs))
    const night = mix(vec3(0.2, 0.21, 0.25), vec3(0.62, 0.54, 0.43), lamps.min(1))
    const day = mix(vec3(0.92, 0.93, 0.93), vec3(1, 0.97, 0.88), glow)
    material.colorNode = mix(night, day, daylight)
    const solid = getViewPosition(screenUV, depth.sample(screenUV).r, uniform(camera.projectionMatrixInverse)).z
    material.opacityNode = body.mul(mix(float(0.8), float(1), glow)).mul(shown).mul(step(solid, positionView.z))
    return material
  }
}

/** As many squares as config.litter.fluff says, each with four numbers of its own */
function createTufts() {
  const plane = new PlaneGeometry(1, 1)
  const geometry = new InstancedBufferGeometry()
  geometry.setIndex(plane.index)
  for (const name of ['position', 'normal', 'uv']) geometry.setAttribute(name, plane.getAttribute(name))
  const random = createRandom(57)
  geometry.setAttribute('seed', new InstancedBufferAttribute(Float32Array.from({ length: config.litter.fluff * 4 }, random), 4))
  geometry.instanceCount = config.litter.fluff
  return geometry
}
