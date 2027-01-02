import { MathUtils } from 'three/webgpu'
import type { Area, Point2 } from '../world/area'
import { curbHalf, kerbHeight, verge } from '../world/kerb-height'
import { fieldGrid } from './field-grid'
import type { SnowField } from './snow-field'
import type { Steps } from './steps'

const { rim, wide, pace } = fieldGrid
/** Metres of snow that stays pressed on a kerb, of the snow there from which it is covered at all, and of snow that covers it by itself */
const cover = { up: 0.02, from: 0.03, to: 0.07, high: 0.2 }
/** How little a place looks like untouched snow where wheels begin to run over it, and where they surely do */
const worn = { from: 0.05, to: 0.3 }
/** Metres from the middle of a kerb over which snow slopes down to the road */
const apron = 0.45
/** Rows beside a kerb worked out in one step */
const rowsPerStep = 16

/** Pieces of kerbs, with the ground behind them to the left of their way */
export type Kerb = [from: Point2, to: Point2]

/** Lets driven snow run over kerbs and the ground behind them, whose tops would stick out of it */
export function* coverKerbs({ field: { left, top, up, blend }, kerbs, area }: { field: SnowField; kerbs: Kerb[]; area: Area }): Steps<void> {
  for (const [[a, b], [c, d]] of kerbs) {
    const length = Math.hypot(c - a, d - b)
    if (length === 0) continue
    const [u, w] = [(c - a) / length, (d - b) / length]
    const [columns, rows] = [findSpan({ from: Math.min(a, c), to: Math.max(a, c), start: left }), findSpan({ from: Math.min(b, d), to: Math.max(b, d), start: top })]
    for (let r = rows[0]; r <= rows[1]; r++) {
      if (r % rowsPerStep === 0) yield
      for (let k = columns[0]; k <= columns[1]; k++) {
        const at = r * wide + k
        if (up[at] <= cover.from || up[at] > cover.high || blend[at] > 1 - worn.from) continue
        const [x, z] = [left + (k - rim) * pace, top + (r - rim) * pace]
        const along = MathUtils.clamp((x - a) * u + (z - b) * w, 0, length)
        const [awayX, awayZ] = [x - a - u * along, z - b - w * along]
        const away = Math.hypot(awayX, awayZ)
        const isBehind = awayX * w - awayZ * u > 0
        const reach = isBehind ? verge.width : apron
        if (away >= reach) continue
        const share = 1 - Math.max(away - curbHalf * 1.5, 0) / (reach - curbHalf * 1.5)
        const least = (kerbHeight(area, [a + u * along, b + w * along]) + cover.up) * (isBehind ? share : MathUtils.smoothstep(share, 0, 1))
        up[at] += Math.max(least - up[at], 0) * MathUtils.smoothstep(up[at], cover.from, cover.to) * MathUtils.smoothstep(1 - blend[at], worn.from, worn.to)
      }
    }
  }
}

/** First and last line of a field that a kerb can reach */
function findSpan({ from, to, start }: { from: number; to: number; start: number }) {
  return [Math.max(Math.ceil((from - verge.width - start) / pace) + rim, 0), Math.min(Math.floor((to + verge.width - start) / pace) + rim, wide - 1)]
}
