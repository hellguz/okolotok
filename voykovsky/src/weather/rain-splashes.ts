import { Mesh, MeshBasicNodeMaterial, Vector2, type InstancedBufferGeometry, type Node, type PerspectiveCamera, type TextureNode, type Vector3 } from 'three/webgpu'
import { attribute, cameraPosition, cross, float, floor, Fn, fract, getScreenPosition, getViewPosition, hash, If, ivec2, max, mix, mod, positionGeometry, positionView, screenUV, smoothstep, step, textureSize, time, uniform, uv, varyingProperty, vec2, vec3, vec4 } from 'three/tsl'
import { createRandom } from '../geometry/create-random'
import type { Environment } from '../environment/environment'
import type { StreetLamps } from '../rendering/street-lamps'
import { createQuads } from './create-quads'
import type { CrownMap } from './crown-map'
import { findRoof } from './find-roof'
import type { NearLights } from './near-lights'
import { rainLight } from './rain-light'
import { readCrowns } from './read-crowns'

/** Metres around the walker in which drops splash, how many places take turns, and splashes per second in each */
const box = new Vector2(24, 24)
const most = 4200
const pace = 2.1
/** How far the middle of these places lies ahead of the eye, as a share of the box */
const lead = 0.3
/** Share of its turn in which a splash is seen, from the shortest to the longest; metres across in drizzle and in a downpour, of the smallest and of what the largest have more */
const lasts = [0.24, 0.5]
const across = { least: [0.024, 0.034], more: [0.04, 0.12] }
/** In a downpour some of the far splashes melt into a white haze low above the ground: which share, metres from the eye, metres across, share of that in height, and how solid */
const spray = { share: 0.16, from: 4, to: 11, across: 0.42, high: 0.3, solid: 0.26 }
/** Water takes most of its colour from what lies behind it: how solid a splash is, and its brightness against that of falling drops */
const solid = 0.8
const bright = [0.62, 0.95]
/** Metres by which the drawn scene may differ from the map of heights where a splash still moves onto it */
const nearby = 0.7
/** Metres aside at which the map must have about the same height, and by how much it may differ: at edges of canopies and cars it lies in between, and splashes would hang in the air */
const edge = { aside: 0.3, most: 0.5 }
/** Places that drops from leaves strike when all crowns drip, against those that a downpour strikes */
const fromLeaves = 0.15
/** Steepest thing on which a splash stands: beside it water only runs down */
const steepest = 0.7
const droplets = [0, 1, 2, 3, 4]

/** Drops that burst on ground, water, cars and all else the rain reaches: a low crown and a few droplets that fly up */
export class RainSplashes extends Mesh<InstancedBufferGeometry, MeshBasicNodeMaterial> {
  private readonly environment: Environment
  private readonly camera: PerspectiveCamera
  private readonly lamps: StreetLamps
  private readonly nearLights: NearLights
  private readonly crowns: CrownMap
  private readonly heavy = uniform(0)
  private readonly middle = uniform(new Vector2())
  /** Share of the places at work that rain strikes in the open, and that drops from leaves strike under dense crowns */
  private readonly struck = uniform(new Vector2())

  constructor({ environment, camera, lamps, nearLights, crowns, depth }: { environment: Environment; camera: PerspectiveCamera; lamps: StreetLamps; nearLights: NearLights; crowns: CrownMap; depth: TextureNode }) {
    super(createQuads(Float32Array.from({ length: most * 4 }, createRandom(57))))
    this.environment = environment
    this.camera = camera
    this.lamps = lamps
    this.nearLights = nearLights
    this.crowns = crowns
    this.frustumCulled = false
    this.readDepth(depth)
  }

  /** ahead is the direction of view */
  update({ rain, ahead }: { rain: number; ahead: Vector3 }) {
    const falling = rain > 0.05 ? Math.min(rain, 1) : 0
    const dripping = this.crowns.dripping.value * fromLeaves
    const working = Math.max(falling, dripping)
    this.visible = working > 0.005
    if (!this.visible) return
    this.geometry.instanceCount = Math.ceil(most * working)
    this.struck.value.set(falling / working, dripping / working)
    this.heavy.value = Math.min(rain, 1) ** 0.6
    this.middle.value.set(ahead.x, ahead.z).multiply(box).multiplyScalar(lead)
  }

  /** After the picture was put together anew */
  readDepth(depth: TextureNode) {
    this.material.dispose()
    this.material = this.createMaterial(depth)
  }

  private createMaterial(depth: TextureNode) {
    const { environment, camera, lamps, nearLights, crowns, heavy, struck } = this
    const [toView, toScreen] = [uniform(camera.projectionMatrixInverse), uniform(camera.projectionMatrix)]
    const [toWorld, fromWorld] = [uniform(camera.matrixWorld), uniform(camera.matrixWorldInverse)]
    const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false })
    const seed = attribute<'vec4'>('seed', 'vec4')
    const light = varyingProperty('vec4', 'splashLight')
    // age from 0 to 1, a number of its own, and how far it has melted into haze
    const burst = varyingProperty('vec3', 'splashBurst')
    material.positionNode = Fn(() => {
      const beat = time.mul(pace).mul(seed.z.mul(0.5).add(0.75)).add(seed.w.mul(60)).toVar()
      const own = seed.x.mul(9000).add(floor(beat).mod(5000).mul(13)).floor().add(1).toVar()
      // each turn has a place on the map, not one that moves with the walker
      const size = vec2(box)
      const middle = cameraPosition.xz.add(this.middle).toVar()
      const offset = mod(vec2(hash(own), hash(own.add(70001))).mul(size).sub(middle), size).sub(size.mul(0.5)).toVar()
      const at = offset.add(middle).toVar()
      const place = vec3(at.x, findRoof({ environment, place: vec3(at.x, 0, at.y) }), at.y).toVar()
      const cover = readCrowns({ crowns, place }).toVar()
      const [chance, through] = [hash(own.add(390001)).toVar(), cover.x.mul(struck.x).toVar()]
      const isFromLeaf = step(through, chance).toVar()
      // most drops are small and a few are heavy, and those splash longer; drops from leaves are all heavy
      const weight = mix(hash(own.add(150001)).pow(3), hash(own.add(150001)).mul(0.5).add(0.5), isFromLeaf).toVar()
      const long = mix(float(lasts[0]), float(lasts[1]), weight.mul(0.7).add(seed.y.mul(0.3)))
      // each begins at a moment of its own within its turn
      const age = fract(beat).sub(hash(own.add(210011)).mul(long.oneMinus())).div(long).toVar()
      const [before, behind] = [edge.aside, -edge.aside].map((aside) => findRoof({ environment, place: vec3(at.x.add(aside), 0, at.y.add(aside)) }))
      const isLevel = step(before.sub(behind).abs(), edge.most)
      const isSeen = step(age, 1).mul(step(0, age)).mul(isLevel).mul(step(chance, through.add(cover.y.mul(struck.y)))).toVar()
      const view = fromWorld.mul(vec4(place, 1)).xyz.toVar()
      If(view.z.lessThan(-0.6).and(isSeen.greaterThan(0)), () => {
        const pixels = vec2(textureSize(depth, 0))
        const first = readScene({ depth, screen: getScreenPosition(view, toScreen), pixels, toView, toWorld }).toVar()
        // the map gives a car one height for bonnet and roof: with the height that is really there, the second look meets the right spot
        const up = first.y.sub(place.y).toVar()
        place.y.addAssign(up.mul(step(up.abs(), nearby)))
        const screen = getScreenPosition(fromWorld.mul(vec4(place, 1)).xyz, toScreen).toVar()
        const met = readScene({ depth, screen, pixels, toView, toWorld }).toVar()
        const rise = readScene({ depth, screen: screen.sub(vec2(0, float(3).div(pixels.y))), pixels, toView, toWorld }).sub(met).toVar()
        // one that finds nothing to stand on would hang in the air
        isSeen.mulAssign(step(met.sub(place).length(), nearby).mul(step(rise.y.abs(), rise.length().mul(steepest))))
        place.assign(mix(place, met, isSeen))
      }).Else(() => { isSeen.assign(0) })
      const away = place.sub(cameraPosition).toVar()
      const distance = away.length().toVar()
      const aside = cross(away, vec3(0, 1, 0)).normalize()
      const wide = mix(float(across.least[0]), float(across.least[1]), heavy).add(mix(float(across.more[0]), float(across.more[1]), heavy).mul(weight)).toVar()
      const haze = smoothstep(spray.from, spray.to, distance).mul(heavy.pow(3)).mul(step(hash(own.add(270001)), spray.share)).toVar()
      const tall = mix(wide.mul(0.8), float(spray.across * spray.high), haze).mul(isSeen)
      wide.assign(mix(wide, float(spray.across), haze).mul(isSeen))
      const look = rainLight({ place: place.add(vec3(0, 0.05, 0)), lamps, nearLights, environment })
      light.assign(vec4(look.xyz.mul(mix(float(bright[0]), float(bright[1]), hash(own.add(330017)))), look.w.mul(smoothstep(0.5, 0.3, offset.div(size).length()))))
      burst.assign(vec3(age, own.mod(997), haze))
      return place.add(aside.mul(positionGeometry.x).mul(wide)).add(vec3(0, 1, 0).mul(positionGeometry.y.add(0.42)).mul(tall))
    })()
    material.colorNode = light.xyz
    const behind = getViewPosition(screenUV, depth.sample(screenUV).r, toView).z
    // stands on the surface it was read from, so it may lie a little behind it
    const cloud = smoothstep(0.5, 0, uv().sub(0.5).length()).mul(burst.x.mul(burst.x.oneMinus()).mul(4)).mul(spray.solid)
    material.opacityNode = mix(drawBurst({ age: burst.x, own: burst.y }), cloud, burst.z).mul(light.w).mul(solid).clamp().mul(step(behind, positionView.z.add(0.12)))
    return material
  }
}

/** Place in the world of what the picture shows at a spot of the screen */
function readScene({ depth, screen, pixels, toView, toWorld }: { depth: TextureNode; screen: Node<'vec2'>; pixels: Node<'vec2'>; toView: Node<'mat4'>; toWorld: Node<'mat4'> }) {
  const spot = screen.clamp(0, 0.999).toVar()
  return toWorld.mul(vec4(getViewPosition(spot, depth.load(ivec2(spot.mul(pixels))).r, toView), 1)).xyz
}

/** Crown and droplets in a square that stands on the ground; some are nearly all crown, others only a few droplets, and most lean to a side */
function drawBurst({ age, own }: { age: Node<'float'>; own: Node<'float'> }) {
  const self = floor(own.add(0.5)).toVar()
  const kind = hash(self.add(5003)).toVar()
  const up = uv().y.sub(0.08)
  const lean = hash(self.add(6007)).sub(0.5).mul(0.9)
  const at = vec2(uv().x.sub(0.5).mul(2).sub(up.mul(lean)), up).toVar()
  const rim = vec2(at.x.div(age.mul(0.5).add(0.12)), at.y.sub(age.mul(age.oneMinus()).mul(0.5)).mul(7)).length()
  const crown = smoothstep(0.45, 0, rim.sub(0.85).abs()).mul(kind.mul(0.55).add(0.25))
  const flying = droplets.map((i) => {
    const way = hash(self.add(i * 131 + 7)).sub(0.5).mul(1.7)
    const lift = hash(self.add(i * 57 + 3)).mul(1.4).add(1.5)
    const spot = vec2(way.mul(age), age.mul(lift).mul(age.oneMinus()))
    const thick = hash(self.add(i * 41 + 11)).mul(0.08).add(0.04)
    return smoothstep(thick, thick.mul(0.3), at.sub(spot).mul(vec2(1, 0.7)).length()).mul(step(kind, hash(self.add(i * 23 + 17)).add(0.35)))
  }).reduce<Node<'float'>>((all, one) => max(all, one), float(0))
  return max(crown, flying).mul(smoothstep(1, 0.6, age))
}
