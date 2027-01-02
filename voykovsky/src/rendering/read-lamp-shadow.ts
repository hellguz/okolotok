import type { Node, TextureNode } from 'three/webgpu'
import { cos, float, Fn, If, interleavedGradientNoise, ivec2, mat2, mix, positionWorld, screenCoordinate, uniform, renderGroup, sin, vec2, vec3 } from 'three/tsl'
import { config } from '../config'

type V3 = [number, number, number]

const [down, out, half, side] = [1 / Math.sqrt(3), Math.sqrt(2 / 3), Math.sqrt(1 / 6), Math.sqrt(1 / 2)]
/** The three ways a lamp looks: the lower faces of a cube standing on its corner, at right angles to each other and in right-handed order */
export const lampFaces: V3[] = [[out, -down, 0], [-half, -down, side], [-half, -down, -side]]
/** Metres in front of a lamp that cast nothing, such as its own head, and the slopes that each face covers: to its neighbours with a margin for soft edges, and outwards up to 6 degrees below level */
export const lampView = { near: 0.5, from: -1.64, to: 1.07 }

/** The widest blur as a slope */
const widest = 0.06
/** Metres below a lamp from which on things are looked for: nothing but twigs comes nearer, and a wider search would step over trunks and posts */
const highest = 3
/** Without a search the edges are as wide as below something that stands this share of the way from the ground to the lamp, as cars, people and trunks do */
const usualGap = 0.35
/** Least blur in pixels of the map, below which these would show */
const narrowest = 0.7
/** Metres by which a surface is moved towards the lamp, for flat ground, for twigs and grass that have no surface of their own, and for leaves, whose crowns shade themselves already */
export const lift = { solid: 0.012, thin: 0.06, leaf: 1 }
/** Least cosine between surface and light for which the slope of the surface is followed */
const leastFacing = 0.15
const goldenAngle = Math.PI * (3 - Math.sqrt(5))
/** Pictures until the noise repeats, and the step that spreads it best */
const [cycle, stride] = [64, 5.588238]

/** Light of a lamp that gets past everything in between, 0 to 1. Edges are sharp where things touch and widen with the distance; the surface itself is followed as a plane, so it needs hardly any lift and nothing seems to float. A pixel reads only one map of a lamp: while its large one appears or goes, noise decides which. map is what StreetLamps keeps about the maps of the lamp, plane is its direction, or nothing for leaves, twigs and grass, lifted one of lift, and noise comes from spreadNoise */
export function readLampShadow({ depths, map, spot, plane, lifted, noise }: { depths: TextureNode; map: Node<'vec4'>; spot: Node<'vec4'>; plane: Node<'vec3'> | undefined; lifted: number; noise: ReturnType<typeof spreadNoise> }) {
  const { mapSize, sharp, sharpSamples, sharpSearch, samples, search } = config.lampShadows
  const { near, from, to } = lampView
  return Fn(() => {
    const lit = float(1).toVar()
    const [first, second, third] = lampFaces.map((face) => vec3(...face))
    const ray = positionWorld.sub(spot.xyz).toVar()
    const parts = vec3(ray.dot(first), ray.dot(second), ray.dot(third)).toVar()
    const isFirst = parts.x.greaterThanEqual(parts.y.max(parts.z)).toVar()
    const isSecond = parts.y.greaterThanEqual(parts.z).toVar()
    // depth in the face, then to its right and up
    const place = isFirst.select(parts.xzy, isSecond.select(parts.yxz, parts.zyx)).toVar()
    const slope = place.yz.div(place.x.max(near)).toVar()
    If(place.x.greaterThan(near).and(slope.x.min(slope.y).greaterThan(from)), () => {
      const isSharp = map.y.greaterThanEqual(0).and(noise.share.lessThan(map.y.fract())).toVar()
      const number = isSharp.select(map.y.floor(), map.x).mul(3).add(isFirst.select(float(0), isSecond.select(float(1), float(2)))).toInt().toVar()
      const layer = isSharp.select(number, number.div(4).add(sharp * 3)).toVar()
      // four small maps share one layer, see LampMaps
      const corner = isSharp.select(vec2(0), vec2(number.mod(2), number.div(2).mod(2)).mul(0.5)).toVar()
      const size = isSharp.select(float(1), float(0.5)).toVar()
      const texel = float((to - from) / mapSize).div(size).toVar()
      // depth in the map is far - across / depth, with both scaled so that near is 0 and the reach of the lamp 1
      const far = spot.w.div(spot.w.sub(near)).toVar()
      const across = far.mul(near).toVar()
      const tilt = vec2(0).toVar()
      if (plane) {
        const normals = vec3(plane.dot(first), plane.dot(second), plane.dot(third))
        const normal = isFirst.select(normals.xzy, isSecond.select(normals.yxz, normals.zyx)).toVar()
        const facing = normal.dot(place).min(place.length().mul(-leastFacing))
        tilt.assign(normal.yz.mul(across).div(facing.negate()))
      }
      const depth = far.sub(across.div(place.x)).sub(across.div(place.x.mul(place.x)).mul(lifted)).sub(tilt.x.abs().add(tilt.y.abs()).mul(texel).mul(0.75)).sub(2 / 65535).toVar()
      const blur = map.w.mul(usualGap).div(place.x).clamp(texel.mul(narrowest), widest).toVar()
      if (sharpSearch + search > 0) {
        const reach = map.w.mul(float(1 / highest).sub(place.x.reciprocal())).clamp(texel.mul(1.5), widest).toVar()
        const [blockers, count] = [float(0).toVar(), float(0).toVar()]
        for (const { point, run } of spreadReads({ isSharp, sharp: sharpSearch, small: search })) {
          run(() => {
            const offset = noise.turn.mul(point).mul(reach).toVar()
            const seen = depths.load(ivec2(findPlace({ slope: slope.add(offset), corner, size }).mul(mapSize))).depth(layer).x.toVar()
            const isBlocker = seen.lessThan(depth.add(tilt.dot(offset))).select(float(1), float(0)).toVar()
            blockers.addAssign(far.sub(seen).mul(isBlocker))
            count.addAssign(isBlocker)
          })
        }
        const nearer = blockers.div(count.max(1)).div(across)
        If(count.greaterThan(0), () => {
          blur.assign(nearer.sub(place.x.reciprocal()).mul(map.w).clamp(texel.mul(narrowest), widest))
        })
      }
      lit.assign(0)
      for (const { point, run } of spreadReads({ isSharp, sharp: sharpSamples, small: samples })) {
        run(() => {
          const offset = noise.turn.mul(point).mul(blur).toVar()
          lit.addAssign(depths.sample(findPlace({ slope: slope.add(offset), corner, size })).depth(layer).compare(depth.add(tilt.dot(offset))).x)
        })
      }
      lit.assign(mix(float(1), lit.div(sharpSamples === samples ? float(samples) : isSharp.select(float(sharpSamples), float(samples))), map.z))
    })
    return lit
  })()
}

/** Only a picture collected over time averages changing noise; any other would flicker */
const shift = uniform(0).setGroup(renderGroup).onFrameUpdate(({ frameId }) => (config.picture.smoothing === 'temporal' ? (frameId % cycle) * stride : 0))

/** Place in a layer, 0 to 1 from its upper left corner; stays half a pixel inside the map, whose neighbours belong to other lamps */
function findPlace({ slope, corner, size }: { slope: Node<'vec2'>; corner: Node<'vec2'>; size: Node<'float'> }) {
  const place = slope.sub(lampView.from).div(lampView.to - lampView.from)
  const margin = 0.5 / config.lampShadows.mapSize
  return vec2(place.x, place.y.oneMinus()).mul(size).clamp(margin, size.sub(margin)).add(corner)
}

/** Noise that differs from pixel to pixel and the turn it gives to the places of the reads; the same for all lamps, so it is worked out once */
export function spreadNoise() {
  const share = interleavedGradientNoise(screenCoordinate.xy.add(shift)).toVar()
  const angle = share.mul(Math.PI * 2).toVar()
  const [across, up] = [cos(angle).toVar(), sin(angle).toVar()]
  return { share, turn: mat2(across, up, up.negate(), across).toVar() }
}

/** Places of the reads in a circle of radius 1, spread evenly like the seeds of a sunflower, for a large and a small map; without any branch if both take the same number */
function spreadReads({ isSharp, sharp, small }: { isSharp: Node<'bool'>; sharp: number; small: number }) {
  return Array.from({ length: Math.max(sharp, small) }, (_, i) => ({
    // past the smaller number only one kind of map is read
    point: sharp === small || i >= Math.min(sharp, small) ? vec2(...seed({ i, count: Math.max(sharp, small) })) : isSharp.select(vec2(...seed({ i, count: sharp })), vec2(...seed({ i, count: small }))),
    run: (read: () => void) => {
      if (i < Math.min(sharp, small)) return read()
      If(sharp > small ? isSharp : isSharp.not(), read)
    },
  }))
}

function seed({ i, count }: { i: number; count: number }): [number, number] {
  const [angle, away] = [i * goldenAngle, Math.sqrt((i + 0.5) / count)]
  return [Math.cos(angle) * away, Math.sin(angle) * away]
}
