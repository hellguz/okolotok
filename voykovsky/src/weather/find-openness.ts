import { MathUtils } from 'three/webgpu'
import { fieldGrid } from './field-grid'
import type { SnowField } from './snow-field'

const { wide, pace } = fieldGrid
/** Squares to the places by which hollows and crests are told, how much darker and lighter they are for how sharply the snow bends, and the most of it */
const bent = { reach: 4, gain: 0.45, most: 0.35 }
/** Light on a flat place */
const level = 0.5

/** How much light reaches a place, from how far it stands above or below the surface around it */
export function findOpenness({ field: { ground, up }, at }: { field: SnowField; at: number }) {
  const { reach } = bent
  let around = 0
  for (const other of [at - reach, at + reach, at - reach * wide, at + reach * wide]) around += (ground[other] + up[other]) / 4
  const low = (around - ground[at] - up[at]) / (reach * pace)
  return level - MathUtils.clamp(low * 2 * bent.gain, -bent.most, bent.most)
}
