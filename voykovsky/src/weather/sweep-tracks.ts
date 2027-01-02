import { MathUtils } from 'three/webgpu'
import type { Point2 } from '../world/area'
import { fieldGrid } from './field-grid'
import { findUnevenness } from './find-unevenness'
import type { SnowField } from './snow-field'
import type { Steps } from './steps'

const { rim, wide, pace } = fieldGrid
const { hypot, max, min } = Math
/** Metres from the middle of a track up to which trams keep the ground free, and where the snow beside it has its whole height; the painted ground ends its packed snow at the first (materials/find-tram-snow.ts) */
const strip = { edge: 1.46, whole: 2.25, ragged: 0.13 }
/** The low bank beside it: metres from the middle of the track to its crest, half its width, its height on deep snow and the depth of that, and how dirty it is */
const bank = { aside: 2.12, width: 0.42, height: 0.16, deep: 0.4, dirt: 0.12 }
/** Metres of snow below which nothing is thrown up, so that ways across the tracks stay flat */
const cleared = { from: 0.08, to: 0.25 }
/** Height of the ridge between two tracks, and metres between tracks that share a strip and that do not */
const ridge = { height: 0.055, near: 4.4, far: 6 }
/** Metres below the ground at which snow is out of sight */
const sunk = -0.05
/**
 * Where two tracks part, the snow in the corner has a round end instead of a point. Facing: how far apart the ways to both have to point (minus their cosine) before a place lies between them;
 * parting: from where on the tracks run side by side and need nothing; metres over which the edge turns; reach: metres from a track up to which places are measured. Also for the painted ground (materials/locate-track.ts)
 */
export const turning = { facing: { none: 0, full: 0.7 }, parting: { full: 0.95, none: 0.995 }, metres: 2.4, reach: 4 }
const { facing, parting, reach } = turning
const rowsPerStep = 16
/** Metres to the nearest track, the way there, and metres to the nearest track on the other side, more the less it lies opposite, and whether the two part. Shared by all, so only one field may be worked on at a time */
const near = { away: new Float32Array(wide * wide), x: new Float32Array(wide * wide), z: new Float32Array(wide * wide), across: new Float32Array(wide * wide), parting: new Float32Array(wide * wide) }

export type TrackPiece = [Point2, Point2]

/** Clears the strip that trams keep free along their tracks, with a soft low bank on both sides and at most a low ridge between two tracks */
export function* sweepTracks({ field, pieces }: { field: SnowField; pieces: TrackPiece[] }): Steps<void> {
  if (!pieces.length) return
  near.away.fill(reach)
  near.across.fill(reach)
  for (const piece of pieces) measurePiece({ field, piece, isAcross: false })
  yield
  for (const piece of pieces) measurePiece({ field, piece, isAcross: true })
  for (let r = 0; r < wide; r++) {
    if (r % rowsPerStep === 0) yield
    for (let k = 0; k < wide; k++) if (near.away[r * wide + k] < reach) sweepPlace({ field, r, k })
  }
}

function sweepPlace({ field: { left, top, up, dirt, blend, bare }, r, k }: { field: SnowField; r: number; k: number }) {
  const at = r * wide + k
  const depth = up[at]
  if (depth <= 0) return
  const uneven = findUnevenness({ x: left + (k - rim) * pace, z: top + (r - rim) * pace }) - 0.9
  // two banks that meet at a sharp angle would end in a pointed corner
  const meeting = max(turning.metres - near.across[at] + near.away[at], 0) / turning.metres
  const away = near.away[at] + uneven * strip.ragged - (meeting * meeting * turning.metres * near.parting[at]) / 4
  const share = MathUtils.smoothstep(away, strip.edge, strip.whole)
  const between = 1 - MathUtils.smoothstep(near.away[at] + near.across[at], ridge.near, ridge.far)
  const thrown = Math.exp(-(((away - bank.aside) / bank.width) ** 2)) * MathUtils.smoothstep(depth, cleared.from, cleared.to)
  const beside = depth * share + bank.height * min(depth / bank.deep, 1) * thrown * (1 + uneven)
  const low = min(depth, ridge.height * (1 + uneven) * MathUtils.smoothstep(away, strip.edge, strip.edge + 0.2))
  const height = max(MathUtils.lerp(beside, low, between), low * 0.5)
  up[at] = away < strip.edge ? sunk * MathUtils.smoothstep(strip.edge - away, 0, 0.15) : height
  dirt[at] = max(dirt[at], bank.dirt * thrown * (1 + uneven))
  blend[at] = min(blend[at], 1 - 0.7 * thrown * (1 - between))
  bare[at] *= share
}

/** Whether a place lies in the strip or on the bank beside it */
export function isSwept({ x, z, pieces }: { x: number; z: number; pieces: TrackPiece[] }) {
  return pieces.some(([[ax, az], [bx, bz]]) => {
    const [dx, dz] = [bx - ax, bz - az]
    const t = MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1)
    return hypot(ax + dx * t - x, az + dz * t - z) < strip.whole
  })
}

/** Notes how far the places around a piece of track are from it */
function measurePiece({ field: { left, top }, piece: [[ax, az], [bx, bz]], isAcross }: { field: SnowField; piece: TrackPiece; isAcross: boolean }) {
  const [dx, dz] = [bx - ax, bz - az]
  const square = dx * dx + dz * dz || 1
  const [west, east] = [findPlace(min(ax, bx) - reach - left), findPlace(max(ax, bx) + reach - left)]
  const [north, south] = [findPlace(min(az, bz) - reach - top), findPlace(max(az, bz) + reach - top)]
  for (let r = north; r <= south; r++) for (let k = west; k <= east; k++) {
    const [x, z] = [left + (k - rim) * pace - ax, top + (r - rim) * pace - az]
    const t = max(min((x * dx + z * dz) / square, 1), 0)
    const [u, w] = [dx * t - x, dz * t - z]
    const away = hypot(u, w)
    const at = r * wide + k
    if (isAcross) {
      const apart = -(u * near.x[at] + w * near.z[at]) / max(away * near.away[at], 1e-6)
      const across = away + (1 - MathUtils.smoothstep(apart, facing.none, facing.full)) * reach
      if (across >= near.across[at]) continue
      near.across[at] = across
      near.parting[at] = 1 - MathUtils.smoothstep(apart, parting.full, parting.none)
      continue
    }
    if (away >= near.away[at]) continue
    near.away[at] = away
    near.x[at] = u
    near.z[at] = w
  }
}

function findPlace(metres: number) {
  return max(0, min(wide - 1, Math.round(metres / pace) + rim))
}
