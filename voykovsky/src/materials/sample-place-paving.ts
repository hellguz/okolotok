import type { Node } from 'three/webgpu'
import { float, int, luminance, mix, sin, smoothstep, step, texture, vec2, vec3 } from 'three/tsl'
import { config } from '../config'
import { pavingEnds, placePaving } from './ground-scans'
import { groundLayers, moreLayersStart, type GroundArrays } from './load-ground-arrays'
import { groundNoise } from './ground-noise'
import type { GroundNoise } from './read-ground-noise'
import { placeGroundScan } from './place-ground-scan'
import { shuffleStones } from './shuffle-stones'

/** Share of their hues that sand and stones keep; in full sun they looked orange with all of it */
const saturation = 0.6

/** Own paving of a place with its colour; kind is green in the kinds map. All kinds have the same size, so one read of each array is enough */
export function samplePlacePaving({ arrays, kind, turn, noise = groundNoise }: { arrays: GroundArrays; kind: Node<'float'>; turn: number; noise?: GroundNoise }) {
  const mean = pickByKind({ values: placePaving.map((scan) => scan.mean), kind })
  const usual = pickByKind({ values: placePaving.map((scan) => scan.tone), kind })
  if (config.groundCost.hidesScans) return { colour: vec3(usual), relief: vec3(0, 1, 0), rough: float(0.9), height: float(0.5) }
  const [columns, rows] = [0, 1].map((side) => pickByKind({ values: placePaving.map(({ slabs }) => slabs?.[side] ?? 1), kind }))
  const isLoose = pickByKind({ values: placePaving.map((scan) => (scan.isLoose ? 1 : 0)), kind }).toVar()
  const plain = layScan({ kind, turn }).toVar()
  const laid = shuffleStones({ st: plain, cells: vec2(columns, rows).toVar(), flips: pickByKind({ values: placePaving.map(({ slabs }) => (slabs ? 1 : 0)), kind }) })
  // nobody sees an edge in gravel, so its picture simply lies elsewhere in every region
  // the widest scan has the fewest cells per metre, and a finer read than needed does no harm
  const region = noise(plain.mul(1.1), 1.1 / Math.max(...placePaving.map(({ size, side }) => side ?? size[0]))).mul(4).add(plain.x.mul(0.3)).add(plain.y.mul(0.2)).floor()
  const st = laid.st.add(sin(vec2(3, 7).mul(region)).mul(isLoose)).toVar()
  const layer = int(pickByKind({ values: placePaving.map((_, index) => findLayer(index)), kind }).add(0.5))
  const packed = texture(arrays.relief, st).depth(layer).grad(laid.across, laid.down)
  const tilt = packed.rg.mul(2).sub(1).mul(laid.flip)
  const up = tilt.dot(tilt).oneMinus().max(0).sqrt()
  const [cosine, sine] = [Math.cos(turn), Math.sin(turn)]
  const relief = vec3(tilt.x.mul(cosine).sub(tilt.y.mul(sine)), up, tilt.x.mul(sine).add(tilt.y.mul(cosine)))
  const scan = texture(arrays.colour, st).depth(layer).grad(laid.across, laid.down)
  const height = packed.a
  const tone = usual.mul(mix(laid.tone, float(1), isLoose))
  const hasColours = arrays.peaks.length === 0
  const pictured = dull(scan.rgb).mul(tone.div(mean))
  if (hasColours && !placePaving.some(({ isRecoloured }) => isRecoloured)) return { colour: pictured, relief, rough: packed.b, height }
  // where the array holds only brightness, see loadGroundArrays, the hues come from the mean ones of stones and joints
  const light = hasColours ? luminance(scan.rgb) : scan.r.mul(pickByKind({ values: placePaving.map((_, index) => arrays.peaks[findLayer(index)]), kind }))
  const [stone, joint] = [placePaving.map((one) => one.stone), placePaving.map((one) => one.joint)].map((hues) => vec3(...pickHue({ hues, kind })))
  const hue = mix(joint, stone, smoothstep(0.15, 0.5, height))
  const recoloured = dull(hue).div(luminance(hue)).mul(light.mul(tone.div(mean)))
  const colour = hasColours ? mix(pictured, recoloured, pickByKind({ values: placePaving.map(({ isRecoloured }) => (isRecoloured ? 1 : 0)), kind })) : recoloured
  return { colour, relief, rough: packed.b, height }
}

/** Place in the picture; kinds with smaller pictures repeat them more often */
function layScan({ kind, turn }: { kind: Node<'float'>; turn: number }) {
  const st = placeGroundScan({ name: 'paving', turn })
  if (!placePaving.some(({ side }) => side)) return st
  return st.mul(pickByKind({ values: placePaving.map(({ size, side }) => size[0] / (side ?? size[0])), kind }))
}

function dull(colour: Node<'vec3'>) {
  return mix(vec3(luminance(colour)), colour, saturation)
}

/** The first two lie where the usual slabs and pavers have their place */
function findLayer(index: number) {
  return index === 0 ? groundLayers.paving.index : index === 1 ? groundLayers.pavers.index : moreLayersStart + index - 2
}

function pickHue({ hues, kind }: { hues: [number, number, number][]; kind: Node<'float'> }): [Node<'float'>, Node<'float'>, Node<'float'>] {
  return [pickByKind({ values: hues.map(([red]) => red), kind }), pickByKind({ values: hues.map(([, green]) => green), kind }), pickByKind({ values: hues.map(([, , blue]) => blue), kind })]
}

/** One of up to four values; the last one also holds for all kinds above it */
function pickByKind({ values: [first, ...others], kind }: { values: number[]; kind: Node<'float'> }): Node<'float'> {
  let value: Node<'float'> = float(first)
  others.forEach((other, index) => {
    value = mix(value, float(other), step(pavingEnds[index], kind))
  })
  return value
}
