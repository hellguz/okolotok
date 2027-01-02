import type { StreetDetailKind } from '../area'
import { scatter } from '../scatter'

/** Share of round manholes that lie above warm mains, which is a guess */
const warmShare = 0.3

/** Tells if a cover in the ground melts the snow above it. Square hatches lie above cables, which stay cold */
export function isWarmCover({ kind, x, z }: { kind: StreetDetailKind; x: number; z: number }) {
  return kind === 'drain' || (kind === 'manhole' && scatter(Math.round(x * 7 + z * 13), 31) < warmShare)
}
