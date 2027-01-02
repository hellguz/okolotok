import { MathUtils } from 'three/webgpu'
import { config } from '../config'
import { fieldGrid } from './field-grid'
import { findTrunkFoot } from './find-trunk-foot'
import { findUnevenness } from './find-unevenness'
import { readField } from './read-field'
import type { SnowField } from './snow-field'
import type { Steps } from './steps'
import type { Trunk } from './trunk'

const { rim, wide, pace } = fieldGrid
const { exp, hypot, max, min } = Math
/** Metres from the bark up to which the wind shapes the snow around a trunk */
const reach = 1.3
/** Metres of snow below which nothing is shaped */
const thin = 0.02
/** Radius of a trunk in metres that holds back as much snow as any, and what is left of it beside the thinnest */
const thick = { radius: 0.24, least: 0.35 }

/** Lets the wind heap snow against the windward side of trunks and blow a hollow behind them */
export function* bankTrunks({ field, trunks }: { field: SnowField; trunks: Trunk[] }): Steps<void> {
  for (const trunk of trunks) {
    bankTrunk({ field, trunk })
    yield
  }
}

function bankTrunk({ field, trunk }: { field: SnowField; trunk: Trunk }) {
  const { left, top, up, blend } = field
  const depth = readField({ field, values: up, x: trunk.x, z: trunk.z })
  if (depth < thin) return
  const { bank, hollow, wind: [windX, windZ] } = config.trunkSnow
  const { x, z, radius } = findTrunkFoot({ trunk, height: depth })
  const size = MathUtils.lerp(thick.least, 1, MathUtils.smoothstep(radius, 0, thick.radius))
  const [high, low] = [min(depth * bank.share, bank.most) * size, min(depth * hollow.share, hollow.most) * size]
  const [column, row, far] = [(x - left) / pace + rim, (z - top) / pace + rim, (radius + reach) / pace]
  for (let r = max(Math.ceil(row - far), 0); r <= min(row + far, wide - 1); r++) for (let k = max(Math.ceil(column - far), 0); k <= min(column + far, wide - 1); k++) {
    const [dx, dz] = [(k - column) * pace, (r - row) * pace]
    const away = hypot(dx, dz)
    const out = max(away - radius, 0)
    if (out > reach) continue
    // the hollow of one trunk never looks like that of the next
    const uneven = findUnevenness({ x: (x + dx) * 1.6, z: (z + dz) * 1.6 }) - 0.9
    const facing = (dx * windX + dz * windZ) / max(away, 0.01) + uneven * 0.4
    // a slow turn from bank to hollow: a steeper crest hides the hollow behind it, and the shade of the picture draws a line there
    const windward = MathUtils.smoothstep(facing, -0.95, 0.95)
    const heaped = high * windward * exp(-((out / bank.width) ** 2)) * (1 + uneven)
    const blown = low * (1 - windward) * (exp(-((out / hollow.width) ** 2)) - 0.3 * exp(-(((out - hollow.width * 2) / hollow.width) ** 2)))
    const at = r * wide + k
    // bare ground beside a trunk stays bare
    const share = MathUtils.smoothstep(up[at], 0, thin)
    up[at] += (heaped - blown) * share
    blend[at] = min(blend[at], MathUtils.smoothstep(out, 0.15, 0.8))
  }
}
