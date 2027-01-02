import type { Node } from 'three/webgpu'
import { dFdx, dFdy, int, max, texture } from 'three/tsl'
import { config } from '../config'
import { noiseCells } from './fill-ground-noise'
import { groundNoise } from './ground-noise'
import type { GroundArrays } from './load-ground-arrays'

/** Noise of the ground at a flat place; perMetre is how many of its cells a metre of ground crosses at most */
export type GroundNoise = (at: Node<'vec2'>, perMetre: number) => Node<'float'>

/** The noise that the layers of the ground share. With config.groundCost.readsNoise it is one read of a layer of the scans instead of four whole-number hashes, where the scans have such a layer; it fades to its mean where its cells get smaller than a pixel, which worked-out noise leaves to the picture collected over time. Call it at the start of a Fn, outside of every branch: p is the place on the ground in metres, whose slopes in the picture are measured here once for all reads */
export function readGroundNoise({ arrays, p }: { arrays: GroundArrays; p: Node<'vec2'> }): GroundNoise {
  const { noiseLayer } = arrays
  if (!config.groundCost.readsNoise || noiseLayer === undefined || config.groundCost.hidesNoise) return (at) => groundNoise(at)
  // texels of the layer that a pixel covers where one cell is a metre wide
  const covered = max(dFdx(p).length(), dFdy(p).length()).mul(arrays.colour.image.width / noiseCells).toVar()
  return (at, perMetre) => texture(arrays.colour, at.div(noiseCells)).depth(int(noiseLayer)).level(covered.mul(perMetre).log2().max(0)).r.mul(2).sub(1)
}
