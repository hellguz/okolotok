import { MathUtils } from 'three/webgpu'
import type { WeatherStores } from './weather-stores'

/** What a heated wall melts of the snow beside it: metres that the gap is wide, the share of the snow left in it and how far the ground shows */
export interface WallGap { width: number; left: number; bare: number }

/** Metres of the gap right after snowfall and after days of it, days that take, and share left then */
const gap = { fresh: 0.07, most: 0.3, calm: 5, wet: 2, left: 0.06 }

/** A narrow shaded gap at first, wider with every calm day and most of all in thaw */
export function findWallGap({ calmDays, wetDays, snowAge }: Pick<WeatherStores, 'calmDays' | 'wetDays' | 'snowAge'>): WallGap {
  const age = MathUtils.clamp(calmDays / gap.calm + (wetDays / gap.wet) * snowAge, 0, 1)
  return { width: MathUtils.lerp(gap.fresh, gap.most, age), left: MathUtils.lerp(0.55, gap.left, age), bare: MathUtils.smoothstep(age, 0.2, 0.8) }
}
