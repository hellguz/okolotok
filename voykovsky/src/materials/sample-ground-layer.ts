import type { Node, TextureNode } from 'three/webgpu'
import { dFdx, dFdy, float, int, luminance, max, texture, vec3 } from 'three/tsl'
import { config } from '../config'
import { groundLayers, type GroundArrays, type GroundLayer } from './load-ground-arrays'
import { mipBias } from './mip-bias'
import { placeGroundScan } from './place-ground-scan'
import type { LaidStones } from './shuffle-stones'

/** Where a scan lies: turn is in radians, moved a shift in widths of the scan, laid the place of every single stone */
interface ScanPlace { turn?: number; moved?: Node<'vec2'>; laid?: LaidStones }

/** One ground scan at its real size: detail (brightness around 1), relief (x and z sideways, y up), roughness and height (0 joints and pores, 1 stones and blade tips) */
export function sampleGroundLayer({ arrays, name, turn = 0, moved, laid }: { arrays: GroundArrays; name: Exclude<GroundLayer, 'asphalt-large'> } & ScanPlace) {
  if (config.groundCost.hidesScans) return { detail: float(1), relief: vec3(0, 1, 0), rough: float(0.9), height: float(0.5) }
  const packed = readScan({ from: texture(arrays.relief, findPlace({ name, turn, moved, laid })).depth(int(groundLayers[name].index)), laid })
  const lean = packed.rg.mul(2).sub(1)
  const tilt = laid ? lean.mul(laid.flip) : lean
  const up = tilt.dot(tilt).oneMinus().max(0).sqrt()
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  const relief = vec3(tilt.x.mul(cos).sub(tilt.y.mul(sin)), up, tilt.x.mul(sin).add(tilt.y.mul(cos)))
  return { detail: sampleGroundDetail({ arrays, name, turn, moved, laid }), relief, rough: packed.b, height: packed.a }
}

/** Brightness of a ground scan compared with its mean */
export function sampleGroundDetail({ arrays, name, turn = 0, moved, laid }: { arrays: GroundArrays; name: GroundLayer } & ScanPlace) {
  const { index, mean } = groundLayers[name]
  if (config.groundCost.hidesScans) return float(1)
  const st = findPlace({ name, turn, moved, laid })
  const scan = texture(arrays.colour, st).depth(int(index))
  const read = name === 'asphalt-large' ? scan.grad(widen(dFdx(st)), widen(dFdy(st))) : readScan({ from: scan, laid })
  // an array that holds the brightness itself, see loadGroundArrays
  const tone = arrays.peaks.length > 0 ? read.r.mul(arrays.peaks[index] / mean) : luminance(read.rgb).div(float(mean))
  return laid ? tone.mul(laid.tone) : tone
}

function findPlace({ name, turn, moved, laid }: { name: GroundLayer } & ScanPlace) {
  if (laid) return laid.st
  const st = placeGroundScan({ name, turn })
  return moved ? st.add(moved) : st
}

/** Neighbouring stones are read at places far from each other, so the steps between pixels have to be named */
function readScan({ from, laid }: { from: TextureNode<'vec4'>; laid?: LaidStones }) {
  return laid ? from.grad(laid.across, laid.down) : from.bias(mipBias)
}

/** A pixel of the large scan is 3 cm wide and its grain would look like cobbles up close, so it is never read finer than about 20 cm */
function widen(step: Node<'vec2'>) {
  return step.mul(max(1, float(0.0065).div(max(step.length(), 1e-7))))
}
