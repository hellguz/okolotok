import { MathUtils } from 'three/webgpu'
import { scatter } from '../scatter'
import { addRock } from './add-rock'
import type { Spot } from './spot'

/** Blocks for each metre of length */
const blocksPerMetre = 1.6

/** Bedrock that breaks out of a slope: split masses that overlap, high in the middle and low at the ends and in front; size is its length in metres */
export function addOutcrop({ spot, size }: { spot: Spot; size: number }) {
  const seed = Math.abs(Math.round(spot.origin.x * 31 + spot.origin.z * 17))
  const count = Math.round(size * blocksPerMetre)
  for (let i = 0; i < count; i++) addRock({ spot, rock: planBlock({ seed: seed + i * 7, size, along: (i + 0.5) / count, isFront: i % 3 === 1 }) })
}

function planBlock({ seed, size, along, isFront }: { seed: number; size: number; along: number; isFront: boolean }) {
  const aside = along * 2 - 1
  const high = size * (0.3 - 0.17 * aside * aside) * (isFront ? 0.5 : 1)
  const middle: [number, number] = [aside * size * 0.42, size * (isFront ? 0.2 : -0.04) + (scatter(seed, 61) - 0.5) * size * 0.1]
  const half: [number, number, number] = [size * MathUtils.lerp(0.2, 0.36, scatter(seed, 62)), high * MathUtils.lerp(0.75, 1.1, scatter(seed, 64)), size * MathUtils.lerp(0.17, 0.27, scatter(seed, 63))]
  return { seed, middle, half, turn: (scatter(seed, 65) - 0.5) * 0.9 }
}
