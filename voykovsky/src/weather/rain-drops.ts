import { MathUtils, Mesh, MeshBasicNodeMaterial, Vector2, Vector3, type InstancedBufferGeometry, type Node, type PerspectiveCamera, type TextureNode } from 'three/webgpu'
import { attribute, cameraPosition, cos, cross, float, floor, Fn, fract, getViewPosition, int, mix, mod, positionGeometry, positionView, screenUV, select, sin, smoothstep, step, time, uniform, uniformArray, uv, varyingProperty, vec3, vec4 } from 'three/tsl'
import { createRandom } from '../geometry/create-random'
import type { Environment } from '../environment/environment'
import type { StreetLamps } from '../rendering/street-lamps'
import { createQuads } from './create-quads'
import type { CrownMap } from './crown-map'
import { findRoof } from './find-roof'
import type { NearLights } from './near-lights'
import { rainLight } from './rain-light'
import { readCrowns } from './read-crowns'

/** Metres of the space in which drops close by fall, how many times larger that of far ones is, and the share of all drops that falls close by */
const box = new Vector3(12, 9, 12)
const larger = new Vector3(3, 2, 3)
const nearShare = 0.4
const most = 15000
/** How slowly the number of drops falls with the strength of the rain: a drizzle is many fine ones */
const thinning = 0.2
/** How fast drops thinner than the picture can show fade with their width, in the lightest rain and in a downpour */
const fading = [0.02, 0.42]
/** How far the middle of both spaces lies ahead of the eye, as a share of their size: hardly a drop falls unseen behind the walker */
const lead = 0.3
/** Smallest and largest drops in drizzle and in a downpour: metres per second downwards and width in metres; seconds that a drop smears in the picture: the eye follows slow ones longer */
const fall = { small: [1.5, 5], large: [2.6, 9.2] }
const width = { small: [0.0004, 0.0009], large: [0.0008, 0.0038] }
const smear = { small: 0.032, large: 0.024 }
/** Sizes with a speed of their own; the wind near the ground carries small drops further than large ones */
const kinds = 8
const drift = { small: 0.75, large: 0.55 }
/** Metres by which air stirs falling drops, and how fast */
const stir = { reach: 0.14, pace: 2.3 }
/** Metres after which curtains of dense rain repeat; how much of the rain falls in them in a downpour */
const curtain = { repeat: 120, share: 0.75 }
/** Share of the picture behind it that a streak covers, how much of that is left before the bright sky, and metres from the eye between which close ones come into view: they are out of focus and pass in a blink */
const solid = 0.9
const beforeSky = 0.5
/** Strength below which a drop is not drawn at all: at night all that no lamp reaches */
const faint = 0.05
const close = { from: 0.7, to: 4, least: 0.35 }
/** Metres of view depth behind which there is only sky */
const skyDepth = -2500

const axes: ('x' | 'y' | 'z')[] = ['x', 'y', 'z']

/** Rain around the walker, moved by the graphics chip: many sizes of drops, each as fast as real ones, from a drizzle that is nearly mist to a downpour that drives in curtains */
export class RainDrops extends Mesh<InstancedBufferGeometry, MeshBasicNodeMaterial> {
  private readonly environment: Environment
  private readonly camera: PerspectiveCamera
  private readonly lamps: StreetLamps
  private readonly nearLights: NearLights
  private readonly crowns: CrownMap
  /** By size of drop: metres fallen since the start, repeating with the larger space, and the speed now */
  private readonly fallen = Array.from({ length: kinds }, () => new Vector3())
  private readonly speeds = Array.from({ length: kinds }, () => new Vector3(0, -1, 0))
  private readonly middle = uniform(new Vector3())
  private readonly heavy = uniform(0)
  /** Metres that the wind has moved the curtains */
  private readonly blown = uniform(new Vector2())
  private seconds = 0

  constructor({ environment, camera, lamps, nearLights, crowns, depth }: { environment: Environment; camera: PerspectiveCamera; lamps: StreetLamps; nearLights: NearLights; crowns: CrownMap; depth: TextureNode }) {
    super(createQuads(createSeeds()))
    this.environment = environment
    this.camera = camera
    this.lamps = lamps
    this.nearLights = nearLights
    this.crowns = crowns
    this.frustumCulled = false
    this.readDepth(depth)
  }

  /** wind is in metres per second along x and z, ahead the direction of view */
  update({ rain, wind: [x, z], ahead, seconds }: { rain: number; wind: [number, number]; ahead: Vector3; seconds: number }) {
    this.visible = rain > 0
    if (!this.visible) return
    this.geometry.instanceCount = Math.ceil(most * Math.min(rain, 1) ** thinning)
    const heavy = Math.min(rain, 1) ** 0.6
    this.heavy.value = heavy
    this.seconds += seconds
    const gust = 1 + this.environment.uniforms.gusts.value * findSway(this.seconds)
    const { lerp } = MathUtils
    for (const [i, speed] of this.speeds.entries()) {
      const size = (i + 0.5) / kinds
      const carried = lerp(drift.small, drift.large, size) * gust
      speed.set(x * carried, -lerp(lerp(fall.small[0], fall.small[1], heavy), lerp(fall.large[0], fall.large[1], heavy), size), z * carried)
      const fallen = this.fallen[i].addScaledVector(speed, seconds)
      // whole spaces are taken off, so numbers stay small and nothing jumps
      for (const axis of axes) fallen[axis] %= box[axis] * larger[axis]
    }
    const { blown, middle } = this
    blown.value.set((blown.value.x + x * gust * seconds) % curtain.repeat, (blown.value.y + z * gust * seconds) % curtain.repeat)
    // in shares of the space; more of it lies above the eye than in the ground unless one looks down
    middle.value.set(ahead.x * lead, MathUtils.clamp(0.2 + ahead.y * 0.4, -lead, lead), ahead.z * lead)
  }

  /** After the picture was put together anew; what falls hides behind the depth of the new one */
  readDepth(depth: TextureNode) {
    this.material.dispose()
    this.material = this.createMaterial(depth)
  }

  private createMaterial(depth: TextureNode) {
    const { environment, camera, lamps, nearLights, crowns, heavy } = this
    const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false })
    const seed = attribute<'vec4'>('seed', 'vec4')
    const light = varyingProperty('vec4', 'rainLight')
    material.positionNode = Fn(() => {
      const weight = fract(seed.w).toVar()
      const kind = int(weight.mul(kinds))
      const size = vec3(box).mul(mix(vec3(1), vec3(larger), floor(seed.w))).toVar()
      const middle = cameraPosition.add(this.middle.mul(size)).toVar()
      const offset = mod(seed.xyz.mul(size).add(uniformArray<'vec3'>(this.fallen, 'vec3').element(kind)).sub(middle), size).sub(size.mul(0.5)).toVar()
      const phase = time.mul(stir.pace).add(offset.x.add(middle.x).mul(0.5)).add(offset.z.add(middle.z).mul(0.37)).add(weight).toVar()
      const place = offset.add(middle).add(vec3(sin(phase), 0, cos(phase)).mul(stir.reach)).toVar()
      const speed = uniformArray<'vec3'>(this.speeds, 'vec3').element(kind).add(vec3(cos(phase), 0, sin(phase).negate()).mul(stir.reach * stir.pace)).toVar()
      const along = speed.normalize().toVar()
      const away = place.sub(cameraPosition).toVar()
      const distance = away.length().toVar()
      const aside = cross(along, away.negate()).normalize()
      // most drops are small
      const wide = mix(mix(float(width.small[0]), float(width.small[1]), heavy), mix(float(width.large[0]), float(width.large[1]), heavy), weight.mul(weight)).toVar()
      // thinner than two pixels would break up into dots, so far ones keep a least width and fade instead; one right before the eye would be a blot
      const drawn = wide.max(distance.mul(0.0019)).min(distance.mul(0.003)).toVar()
      const long = speed.length().mul(mix(float(smear.small), float(smear.large), heavy)).mul(fract(seed.x.mul(57)).mul(0.5).add(0.75)).toVar()
      const isSeen = step(findRoof({ environment, place }), place.y.sub(long.mul(0.4))).mul(step(close.from, distance)).toVar()
      // under leaves the same few drops come through all the way down
      isSeen.mulAssign(step(fract(seed.x.mul(91).add(seed.y.mul(57))), readCrowns({ crowns, place }).x))
      const look = rainLight({ place, lamps, nearLights, environment })
      // round spaces within the square ones, so that turning changes nothing in view
      const edge = smoothstep(0.5, 0.36, offset.xz.div(size.xz).length()).mul(smoothstep(0.5, 0.4, offset.y.div(size.y).abs()))
      const near = smoothstep(close.from, close.to, distance).mul(1 - close.least).add(close.least)
      const dense = mix(float(1), this.findCurtain(place), heavy.mul(heavy).mul(curtain.share))
      light.assign(vec4(look.xyz, look.w.mul(wide.div(drawn).min(1).pow(mix(float(fading[0]), float(fading[1]), heavy))).mul(edge).mul(near).mul(dense).sub(faint).max(0)))
      isSeen.mulAssign(step(0.0001, light.w))
      return place.add(aside.mul(positionGeometry.x).mul(drawn).mul(isSeen)).add(along.mul(positionGeometry.y).mul(long).mul(isSeen))
    })()
    const streak = smoothstep(0.5, 0, uv().x.sub(0.5).abs()).mul(smoothstep(0.5, 0.1, uv().y.sub(0.5).abs()))
    material.colorNode = light.xyz
    const behind = getViewPosition(screenUV, depth.sample(screenUV).r, uniform(camera.projectionMatrixInverse)).z.toVar()
    material.opacityNode = streak.mul(solid).mul(light.w).mul(select(behind.lessThan(skyDepth), float(beforeSky), float(1))).clamp().mul(step(behind, positionView.z))
    return material
  }

  /** How dense the rain is at a place, around 1: broad bands that the wind drives along */
  private findCurtain(place: Node<'vec3'>) {
    const at = place.xz.sub(this.blown).mul((Math.PI * 2) / curtain.repeat).toVar()
    const waves = sin(at.x.mul(3).add(at.y)).add(sin(at.y.mul(6).sub(at.x.mul(4)).add(1.7))).add(sin(at.x.mul(9).sub(at.y.mul(5)).add(4)))
    return smoothstep(-1.6, 1.8, waves).mul(1.7).add(0.1)
  }
}

/** Swelling and easing of the wind, from about -0.5 to 0.6 */
function findSway(seconds: number) {
  return Math.sin(seconds * 0.41) * 0.25 + Math.sin(seconds * 0.97 + 1.3) * 0.18 + Math.sin(seconds * 2.3 + 0.4) * 0.1
}

/** Place in the space, and size from 0 to 1 to which far drops add 1; near and far ones take turns, so light rain has both */
function createSeeds() {
  const random = createRandom(91)
  const seeds = new Float32Array(most * 4)
  for (let i = 0; i < most; i++) {
    for (let k = 0; k < 3; k++) seeds[i * 4 + k] = random()
    seeds[i * 4 + 3] = random() * 0.999 + ((i * nearShare) % 1 < nearShare ? 0 : 1)
  }
  return seeds
}
