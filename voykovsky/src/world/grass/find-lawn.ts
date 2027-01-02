import type { Node, Texture } from 'three/webgpu'
import { float, floor, hash, If, int, max, min, mix, mx_noise_float, smoothstep, step, texture, vec2, vec3, vec4 } from 'three/tsl'
import type { Environment } from '../../environment/environment'
import { readFluff } from '../../litter/read-fluff'
import { readLitter } from '../../litter/read-litter'
import { createLawnColour } from '../../materials/create-lawn-colour'
import { createSoilEdge } from '../../materials/create-soil-edge'
import { findWater } from '../../weather/find-water'
import { hasWearMap } from '../../materials/ground-scans'
import { readGroundState } from '../../weather/read-ground-state'
import { readSoil } from '../../weather/read-soil'
import type { Area } from '../area'

/** Metres of a mown lawn, and what long grass on slopes and in corners has more */
const mown = 0.082
const long = 0.17
/** Weeds and grass that nobody mows, by the railway and along fences */
const weeds = 0.42
/** Blades that feet and wheels have pressed into mud */
const mudColour = vec3(0.034, 0.027, 0.018)

export interface LawnInput { environment: Environment; area: Area; surfaces: Texture; kinds: Texture }

/**
 * What the chip needs to know about one square of lawn: hard is how much paving, asphalt, soil or house its four corners have (.5 is the edge itself),
 * tone the colour of the ground there with the share of blades that stand, height in metres, sink the metres of snow and water around the blades, and fluff how much poplar fluff hangs in them.
 * Whole numbers of hard are two hundredths of paving, the rest is how bare the soil is there
 */
export function findLawn({ environment, area, surfaces, kinds, middle, cell, slope }: LawnInput & { middle: Node<'vec2'>; cell: number; slope: Node<'vec2'> }) {
  const { litter, litterDecay, fluff, straw, mud, snowDepth, snowCover, flood, puddles } = environment.uniforms
  const half = vec2(area.halfX, area.halfZ)
  const corners = [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].map(([x, z]) => findHard({ surfaces, half, at: middle.add(vec2(x * cell, z * cell)) }))
  const isBed = step(0.6, texture(kinds, middle.add(half).div(half.mul(2))).level(float(0)).b)
  // tufts reach into the edge of bare soil and gaps into the lawn, a hand's width each
  const torn = mx_noise_float(middle.mul(3.3).add(33)).mul(3).toVar()
  const [paved, bare] = [corners.map((corner) => corner.x), corners.map((corner) => corner.y.add(corner.y.mul(corner.y.oneMinus()).mul(torn)).clamp())]
  const hard = floor(vec4(paved[0], paved[1], paved[2], paved[3]).add(isBed).mul(200)).add(vec4(bare[0], bare[1], bare[2], bare[3]).mul(0.98))
  const { colour, thin } = createLawnColour({ at: middle, environment })
  const wear = readSoil({ environment, at: middle }).y.toVar()
  // mud comes up where the lawn is trodden or thin, and leaves closed lawn alone
  const muddy = smoothstep(0.22, 0.7, wear.add(thin.mul(0.3))).mul(mud).toVar()
  // after the winter more soil than grass shows
  const lasting = straw.mul(0.4).add(muddy.mul(0.45)).oneMinus()
  // many blades under a carpet of leaves are pressed down; between flat old ones they come through
  const pressed = litter.mul(readLitter({ environment, place: middle }).under).mul(litterDecay.mul(-0.3).add(0.7)).clamp().toVar()
  const cover = smoothstep(0.2, 0.95, wear).oneMinus().mul(smoothstep(0.42, 0.86, thin).mul(0.8).oneMinus()).mul(lasting).mul(pressed.oneMinus())
  // mown unevenly: short lawn with taller islands and tufts; nobody mows steep slopes often
  const island = mx_noise_float(middle.mul(0.17).add(90)).mul(0.5).add(0.5)
  const tuft = mx_noise_float(middle.mul(1.1).add(7)).mul(0.5).add(0.5)
  const wild = max(smoothstep(0.2, 0.42, slope.length()), smoothstep(0.72, 0.9, island).mul(0.35))
  const lawn = wild.mul(long).add(mown).mul(island.mul(0.6).add(0.7)).mul(tuft.mul(0.7).add(0.65)).mul(wear.mul(0.4).oneMinus()).mul(cover.mul(0.35).add(0.65)).mul(straw.mul(0.25).oneMinus()).mul(pressed.mul(0.4).oneMinus())
  const height = hasWearMap ? lawn.add(findWeeds({ environment, at: middle, tuft }).mul(cover)) : lawn
  const drift = texture(environment.cover.tile, middle.div(23)).depth(int(0)).level(float(0)).r
  // the same drifts that lay-snow.ts draws
  const sink = snowDepth.mul(snowCover).mul(drift.mul(0.9).add(0.55)).toVar()
  If(puddles.add(flood).greaterThan(0), () => { sink.addAssign(findWater({ environment, at: middle, isRoad: float(0) }).depth.max(0)) })
  // whole squares of bare soil keep a blade or two, but only in some of them
  const isAlone = step(0.97, min(min(bare[0], bare[1]), min(bare[2], bare[3]))).mul(step(0.3, hash(middle.x.mul(8).add(9000).toUint().mul(40009).add(middle.y.mul(8).add(9000).toUint()))))
  const caught = float(0).toVar()
  If(fluff.greaterThan(0), () => { caught.assign(fluff.mul(readFluff({ environment, place: middle })).mul(mx_noise_float(middle.mul(0.9)).mul(0.35).add(0.3)).clamp()) })
  return { hard: hard.toVar(), isOpen: min(min(paved[0], paved[1]), min(paved[2], paved[3])).add(isBed).add(isAlone).lessThan(0.4), tone: vec4(mix(colour, mudColour, muddy.mul(0.85)), cover).toVar(), height: height.toVar(), sink, fluff: caught }
}

/** Metres of tall growth, thick in some places and open in others */
function findWeeds({ environment, at, tuft }: { environment: Environment; at: Node<'vec2'>; tuft: Node<'float'> }) {
  return readGroundState({ environment, at }).z.mul(weeds).mul(smoothstep(0.15, 0.75, tuft).mul(0.8).add(0.35))
}

/** In x paving, and soil that borders on it, or blades would grow on the kerb; in y soil that grass may creep into */
function findHard({ surfaces, half, at }: { surfaces: Texture; half: Node<'vec2'>; at: Node<'vec2'> }) {
  const mask = texture(surfaces, at.add(half).div(half.mul(2))).level(float(0)).toVar()
  const moved = texture(surfaces, createSoilEdge({ at }).add(half).div(half.mul(2))).level(float(0)).toVar()
  return vec2(max(max(mask.r, mask.g), mask.b.mul(max(moved.r, moved.g)).mul(0.9)).min(1), moved.b).toVar()
}
