import { Mesh, MeshBasicNodeMaterial, Vector3, Vector4, type InstancedBufferGeometry, type PerspectiveCamera, type TextureNode } from 'three/webgpu'
import { attribute, cameraPosition, cos, cross, float, floor, Fn, fract, getViewPosition, hash, If, instanceIndex, int, mix, mod, positionGeometry, positionView, screenUV, select, sin, smoothstep, step, time, uniform, uniformArray, uv, varyingProperty, vec2, vec3, vec4 } from 'three/tsl'
import { createRandom } from '../geometry/create-random'
import type { Environment } from '../environment/environment'
import type { StreetLamps } from '../rendering/street-lamps'
import type { Area } from '../world/area'
import { createQuads } from './create-quads'
import type { CrownMap } from './crown-map'
import { findCrownBottom } from './find-crown-bottom'
import { findRoof } from './find-roof'
import type { NearLights } from './near-lights'
import { rainLight } from './rain-light'
import { readCrowns } from './read-crowns'

/** Places under the nearest trees, and places that look for the edge of a canopy close by */
const [treesNear, perTree, atEdges] = [14, 96, 640]
const fromTrees = treesNear * perTree
/** Metres around the walker in which edges are looked for, and in which trees drip */
const box = 12
const reach = 16
/** Metres from the open ground up to an edge that drips: higher ones have gutters, lower ones are cars */
const edge = { least: 1.9, most: 6.5 }
/** Steps in which a place looks for an edge, metres of each, and drips that it lets fall from the one it found */
const [strides, stride, stays] = [4, 0.7, 12]
const gravity = 9.8
/** Metres of a tree below which nobody stands under it */
const bush = 4
/** Fastest fall in metres per second, width in metres, seconds that they smear, and how solid they look */
const [fastest, width, smear, solid] = [8, 0.0075, 0.045, 0.95]
/** Seconds between two drips of a place in a tree and at an edge */
const pause = { tree: 2, edge: 1.1 }
/** Seconds in which canopies are soaked, and in which they drip dry after the rain */
const [soaking, drying] = [20, 90]

/** Heavy drops that gather on leaves, branches and canopies and fall from there, also for a while after the rain */
export class RainDrips extends Mesh<InstancedBufferGeometry, MeshBasicNodeMaterial> {
  private readonly environment: Environment
  private readonly camera: PerspectiveCamera
  private readonly lamps: StreetLamps
  private readonly nearLights: NearLights
  private readonly crowns: CrownMap
  /** Everything a tree needs to drip: x, z, height of the ground and radius of its crown */
  private readonly trees: Vector4[]
  private readonly nearest = Array.from({ length: treesNear }, () => new Vector4(0, 0, 0, 0))
  /** How many places at the edges of canopies drip */
  private readonly soaked = uniform(0)
  private readonly ahead = uniform(new Vector3())
  private untilSearch = 0

  constructor({ environment, camera, lamps, nearLights, crowns, depth, area, heightAt }: { environment: Environment; camera: PerspectiveCamera; lamps: StreetLamps; nearLights: NearLights; crowns: CrownMap; depth: TextureNode; area: Area; heightAt: (spot: { x: number; z: number }) => number }) {
    super(createQuads(Float32Array.from({ length: (fromTrees + atEdges) * 4 }, createRandom(23))))
    this.environment = environment
    this.camera = camera
    this.lamps = lamps
    this.nearLights = nearLights
    this.crowns = crowns
    this.trees = area.trees.filter(([, , , height]) => height >= bush).map(([, x, z, , radius]) => new Vector4(x, z, heightAt({ x, z }), radius))
    this.frustumCulled = false
    this.readDepth(depth)
  }

  update({ rain, ahead, seconds }: { rain: number; ahead: Vector3; seconds: number }) {
    const { soaked } = this
    soaked.value = rain > 0.05 ? Math.min(soaked.value + (seconds * Math.min(rain * 2, 1)) / soaking, 1) : Math.max(soaked.value - seconds / drying, 0)
    this.visible = soaked.value > 0 || this.crowns.dripping.value > 0.01
    this.ahead.value.copy(ahead)
    this.untilSearch -= seconds
    if (!this.visible || this.untilSearch > 0) return
    this.untilSearch = 0.5
    this.findTrees(ahead)
  }

  /** After the picture was put together anew */
  readDepth(depth: TextureNode) {
    this.material.dispose()
    this.material = this.createMaterial(depth)
  }

  /** A tree keeps its number while it stays near, so its drips do not jump */
  private findTrees(ahead: Vector3) {
    const { nearest, camera: { position } } = this
    const [x, z] = [position.x + ahead.x * reach * 0.5, position.z + ahead.z * reach * 0.5]
    for (const tree of nearest) if (Math.hypot(tree.x - x, tree.y - z) > reach) tree.w = 0
    for (const tree of this.trees) {
      if (Math.hypot(tree.x - x, tree.y - z) > reach * 0.9 || nearest.some((one) => one.w > 0 && one.x === tree.x && one.y === tree.y)) continue
      const free = nearest.find((one) => one.w === 0)
      if (!free) return
      free.copy(tree)
    }
  }

  private createMaterial(depth: TextureNode) {
    const { environment, camera, lamps, nearLights, crowns, soaked } = this
    const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false })
    const seed = attribute<'vec4'>('seed', 'vec4')
    const light = varyingProperty('vec4', 'dripLight')
    material.positionNode = Fn(() => {
      const isTree = instanceIndex.lessThan(fromTrees)
      const turn = select(isTree, float(pause.tree), float(pause.edge)).mul(seed.z.mul(0.8).add(0.6)).toVar()
      const beat = time.div(turn).add(seed.w.mul(70)).toVar()
      // counted within 0 and 6000, because hash() takes whole numbers from 0
      const count = floor(beat).mod(6000).toVar()
      const self = floor(seed.x.mul(9000)).toVar()
      const own = count.mul(17).add(self).toVar()
      // no place drips like a clock
      const seconds = fract(beat).mul(turn).sub(hash(own.add(20011)).mul(turn).mul(0.5)).toVar()
      const isSeen = step(0, seconds).toVar()
      const start = vec3(0).toVar()
      If(isTree, () => {
        const tree = uniformArray<'vec4'>(this.nearest, 'vec4').element(int(instanceIndex).div(perTree)).toVar()
        // each place keeps to a twig of its own
        const spot = tree.xy.add(vec2(cos(seed.x.mul(6.283)), sin(seed.x.mul(6.283))).mul(seed.y.sqrt()).mul(tree.w).mul(0.95)).toVar()
        const under = findCrownBottom({ crowns, place: vec3(spot.x, 0, spot.y) }).toVar()
        start.assign(vec3(spot.x, under.add(seed.y.mul(0.8)), spot.y))
        // bare twigs let few drops fall, and rain has to get to a tree past roofs
        const dense = readCrowns({ crowns, place: vec3(spot.x, tree.z, spot.y) }).y
        isSeen.mulAssign(step(0.01, tree.w).mul(step(hash(own.add(40009)), crowns.dripping.mul(dense.mul(0.85).add(0.1)))).mul(step(findRoof({ environment, place: start }), start.y)))
      }).Else(() => {
        const stay = floor(count.div(stays)).mul(29).add(self).toVar()
        const middle = cameraPosition.xz.add(vec2(this.ahead.x, this.ahead.z).mul(box * 0.3))
        const at = mod(vec2(hash(stay), hash(stay.add(70001))).mul(box).sub(middle), box).sub(box / 2).add(middle).toVar()
        const angle = hash(stay.add(90001)).mul(Math.PI * 2).toVar()
        const way = vec2(cos(angle), sin(angle)).mul(stride).toVar()
        const low = findRoof({ environment, place: vec3(at.x, 0, at.y) }).toVar()
        const isFound = float(0).toVar()
        for (let i = 1; i <= strides; i++) {
          If(isFound.equal(0), () => {
            const next = at.add(way).toVar()
            const high = findRoof({ environment, place: vec3(next.x, 0, next.y) }).toVar()
            const rise = high.sub(low).toVar()
            If(rise.greaterThan(edge.least).and(rise.lessThan(edge.most)), () => {
              isFound.assign(1)
              // the edge lies between the two spots: halving twice finds it to a hand's breadth
              const [open, covered] = [at.toVar(), next.toVar()]
              for (let k = 0; k < 2; k++) {
                const half = open.add(covered).mul(0.5).toVar()
                const isOver = step(low.add(edge.least), findRoof({ environment, place: vec3(half.x, 0, half.y) })).toVar()
                covered.assign(mix(covered, half, isOver))
                open.assign(mix(half, open, isOver))
              }
              start.assign(vec3(open.x, high.sub(0.12), open.y))
            }).Else(() => {
              at.assign(next)
              low.assign(high)
            })
          })
        }
        isSeen.mulAssign(isFound.mul(step(hash(own.add(40009)), soaked)))
      })
      const speed = seconds.mul(gravity).min(fastest).toVar()
      const place = start.sub(vec3(0, seconds.mul(seconds).mul(gravity / 2), 0)).toVar()
      const away = place.sub(cameraPosition).toVar()
      const distance = away.length().toVar()
      isSeen.mulAssign(step(0.6, distance))
      const aside = cross(away, vec3(0, 1, 0)).normalize()
      const wide = float(width).mul(seed.y.mul(0.5).add(0.7))
      const drawn = wide.max(distance.mul(0.0026)).min(distance.mul(0.0045)).toVar()
      const look = rainLight({ place, lamps, nearLights, environment })
      light.assign(vec4(look.xyz, look.w.mul(wide.div(drawn).min(1).pow(0.3)).mul(smoothstep(reach, reach * 0.6, distance))))
      return place.add(aside.mul(positionGeometry.x).mul(drawn).mul(isSeen)).add(vec3(0, 1, 0).mul(positionGeometry.y).mul(speed.mul(smear).add(wide)).mul(isSeen))
    })()
    const drop = smoothstep(0.5, 0.1, uv().x.sub(0.5).abs()).mul(smoothstep(0.5, 0.25, uv().y.sub(0.5).abs()))
    material.colorNode = light.xyz
    const behind = getViewPosition(screenUV, depth.sample(screenUV).r, uniform(camera.projectionMatrixInverse)).z
    material.opacityNode = drop.mul(solid).mul(light.w).clamp().mul(step(behind, positionView.z))
    return material
  }
}
