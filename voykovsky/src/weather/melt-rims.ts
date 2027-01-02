import { MathUtils } from 'three/webgpu'
import { fieldGrid } from './field-grid'
import { findUnevenness } from './find-unevenness'
import type { SnowField } from './snow-field'
import type { Steps } from './steps'

const { rim, wide, pace } = fieldGrid
/** Metres that a thaw eats from thin snow at most, and the height above which it does not */
const eaten = { most: 0.06, high: 0.16 }
/** How much narrower its bays are than those of heaps */
const scale = 1.3
/** Rows worked out in one step */
const rowsPerStep = 16

/** Lets the rims of old heaps run in and out, thin as they are, for sun and drops melt them unevenly */
export function* meltRims({ field: { left, top, up }, age }: { field: SnowField; age: number }): Steps<void> {
  if (age <= 0) return
  for (let r = 0; r < wide; r++) {
    if (r % rowsPerStep === 0) yield
    for (let k = 0; k < wide; k++) {
      const at = r * wide + k
      if (up[at] <= 0 || up[at] >= eaten.high) continue
      const uneven = findUnevenness({ x: (left + (k - rim) * pace) * scale, z: (top + (r - rim) * pace) * scale })
      up[at] -= Math.max(1.5 - uneven, 0) * age * eaten.most * (1 - MathUtils.smoothstep(up[at], 0, eaten.high))
    }
  }
}
