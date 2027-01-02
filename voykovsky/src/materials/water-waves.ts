import type { Node } from 'three/webgpu'
import { bool, cameraPosition, cos, floor, fract, hash, If, int, log, positionWorld, sin, smoothstep, texture, time, vec2, vec4 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { findCurrent } from './find-current'

/** Metres between the drops of the first layer of rings, and rings per second */
const ring = { cell: 0.3, pace: 1.6, steep: 0.34 }
/** Slope of the waves of a current, and of those that stand over the bumps of its bed */
const stream = { steep: 0.5, bumps: 0.3 }
/** Metres around the middle of a grate in which water turns, more than the grate covers, its slope, how fast its arms turn, and the foam on them */
const whirl = { reach: 0.85, steep: 0.4, pace: 5, foam: 0.4 }

/** Slope of the surface of standing or running water along x and z, in z the height of the waves of a current, -.5 to .5, and in w what drifts on it, foam above and dirt below 0: ripples of the wind, currents, whirls over drains and rings of drops. way is the direction of flow of read-water-map.ts, bed the slope of the ground below, current the waves of find-current.ts if they are known already, street 0 behind a kerb, where nothing turns although a grate is near */
export function waterWaves({ at, environment, way, streaming, depth, bed, current, street }: { at: Node<'vec2'>; environment: Environment; way: Node<'vec2'>; streaming: Node<'float'>; depth: Node<'float'>; bed?: Node<'vec2'>; current?: Node<'vec4'>; street?: Node<'float'> }) {
  const { wind, windDirection, rain } = environment.uniforms
  const distance = positionWorld.sub(cameraPosition).length().toVar()
  const slope = vec2(0).toVar()
  const carried = vec2(0).toVar()
  // a film of a few millimetres is too thin for waves
  const deep = smoothstep(0.002, 0.03, depth)
  If(distance.lessThan(70), () => {
    const blown = vec2(cos(windDirection), sin(windDirection)).mul(time)
    const near = readSlope({ environment, at: at.sub(blown.mul(0.22)).div(1.3) }).add(readSlope({ environment, at: at.yx.sub(blown.yx.mul(0.16)).div(2.9) }))
    slope.addAssign(near.mul(wind.mul(0.011).add(0.006).min(0.1)).mul(deep.mul(0.8).add(0.2)).mul(smoothstep(70, 15, distance)))
  })
  If(streaming.greaterThan(0.02).and(distance.lessThan(45)), () => {
    const fade = streaming.mul(smoothstep(45, 15, distance)).toVar()
    // close to a drain the way holds the distance to it
    const toDrain = way.mul(3).toVar()
    const reach = toDrain.length().max(0.02).toVar()
    const waves = (current ?? findCurrent({ environment, at, thin: bool(false) })).mul(smoothstep(0.2, whirl.reach, reach)).toVar()
    slope.addAssign(waves.xy.mul(stream.steep).mul(fade))
    if (bed) slope.addAssign(bed.mul(stream.bumps).mul(fade))
    carried.assign(waves.zw.mul(smoothstep(45, 15, distance)))
    If(reach.lessThan(whirl.reach), () => {
      const inwards = toDrain.div(reach).toVar()
      const turned = vec2(inwards.y.negate(), inwards.x)
      // uneven arms, or they would look drawn
      const uneven = sin(at.x.mul(7).add(sin(at.y.mul(5)).mul(2)))
      const arms = sin(inwards.y.atan(inwards.x).mul(3).add(log(reach).mul(7)).add(uneven).add(time.mul(whirl.pace))).toVar()
      const strong = smoothstep(whirl.reach, 0.3, reach).mul(street ?? 1).toVar()
      const flakes = sin(inwards.y.atan(inwards.x).mul(17).add(log(reach).mul(31)).add(uneven.mul(5)).add(time.mul(whirl.pace * 3))).mul(0.5).add(0.5)
      slope.addAssign(inwards.negate().mul(0.6).add(turned.mul(arms)).mul(whirl.steep).mul(strong).mul(fade))
      carried.addAssign(vec2(arms.mul(0.12), smoothstep(0.45, 1, arms.mul(uneven.mul(0.3).add(0.7))).mul(smoothstep(0.35, 0.9, flakes)).mul(whirl.foam)).mul(strong).mul(smoothstep(45, 15, distance)))
    })
  })
  If(rain.greaterThan(0).and(distance.lessThan(32)), () => {
    slope.addAssign(rings({ at, rain }).mul(smoothstep(32, 9, distance)).mul(smoothstep(0, 0.006, depth)))
  })
  return vec4(slope, carried)
}

/** The tile of loose snow has slopes that serve for ripples too */
function readSlope({ environment, at }: { environment: Environment; at: Node<'vec2'> }) {
  return texture(environment.cover.tile, at).depth(int(0)).yz.sub(0.5).mul(2)
}

/** Rings that drops leave on a puddle, as a slope */
function rings({ at, rain }: { at: Node<'vec2'>; rain: Node<'float'> }) {
  return [0, 1, 2].map((layer) => {
    const place = at.div(ring.cell * (1 + layer * 0.4)).add(layer * 17.3)
    const cell = floor(place)
    // hash needs a number above 0: it turns every negative one into the same value, and all drops would fall together
    const id = cell.x.mod(997).add(cell.y.mod(991).mul(997)).add(1 + layer * 400).toVar()
    // every place has its own rhythm, so that drops never fall into step
    const beat = time.mul(hash(id.add(11)).mul(0.7).add(0.65)).mul(ring.pace).add(hash(id).mul(50)).toVar()
    const drop = id.add(floor(beat).mul(37)).toVar()
    const age = fract(beat).toVar()
    const middle = vec2(hash(drop.add(3)), hash(drop.add(5))).mul(0.4).add(0.3)
    const away = fract(place).sub(middle).toVar()
    const distance = away.length().max(0.001).toVar()
    const front = distance.sub(age.mul(0.5)).toVar()
    const wave = sin(front.mul(60)).mul(smoothstep(0.1, 0, front.abs()))
    const falls = smoothstep(hash(drop.add(9)), hash(drop.add(9)).add(0.1), rain.mul(1.1).add(0.12))
    return away.div(distance).mul(wave).mul(age.oneMinus()).mul(smoothstep(0.5, 0.3, distance)).mul(falls)
  }).reduce((sum, one) => sum.add(one)).mul(ring.steep)
}
