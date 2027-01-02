import { Vector3 } from 'three/webgpu'
import { findUnevenness } from './find-unevenness'
import type { LedgeSnow } from './ledge-snow'
import type { SnowPoint, SnowSheet } from './snow-sheet'

/** The round edge of a heap from its foot in: metres in and out per metre of snow, and share of its height */
const rim = [{ inward: 0, out: 0.02, rise: 0 }, { inward: 0, out: 0.13, rise: 0.3 }, { inward: 0.16, out: 0, rise: 0.75 }, { inward: 0.8, out: 0, rise: 1 }]
/** Most of the width that the edge on one side takes, metres between points on the top and the most points there */
const widest = 0.42
const pace = { metres: 0.6, most: 5 }
/** How much the top bulges and is uneven, as shares of its height */
const swell = { bulge: 0.08, lumps: 0.28 }
const [along, aside, place] = [new Vector3(), new Vector3(), new Vector3()]

/** A line of points across a heap: place on the ledge, 0-1, metres out over its edge and share of the height */
interface Line { at: number; out: number; rise: number }

/** Snow on a seat, a canopy or another top as one rounded, slightly uneven heap */
export function roundLedgeSnow({ ledge, metres, wall }: LedgeSnow): SnowSheet {
  const [corner, next, , last] = ledge
  along.subVectors(next, corner)
  aside.subVectors(last, corner)
  const [length, width] = [along.length(), aside.length()]
  const [columns, lines] = [listLines({ length, metres }), listLines({ length: width, metres })]
  const rows = lines.map((line) => columns.map((column): SnowPoint => {
    place.copy(corner).addScaledVector(along, column.at).addScaledVector(aside, line.at)
    const lumps = 1 + (findUnevenness({ x: place.x * 1.3, z: place.z * 1.3 + place.y }) - 0.9) * swell.lumps
    const bulge = 1 + swell.bulge * (1 - ((column.at - 0.5) ** 2 + (line.at - 0.5) ** 2) * 4)
    const [far, wide] = [(column.out * metres) / length, (line.out * metres) / width]
    // the sky counts at the corners: the coarse map of shelters may hold the middle of a step for the inside of the house
    const sky = ledge[line.at < 0.5 ? (column.at < 0.5 ? 0 : 1) : column.at < 0.5 ? 3 : 2]
    const up = metres * column.rise * line.rise * lumps * bulge
    return { x: sky.x, y: sky.y, z: sky.z, outX: place.x - sky.x + along.x * far + aside.x * wide, outZ: place.z - sky.z + along.z * far + aside.z * wide, up: place.y - sky.y + up, blend: 0 }
  }))
  return { rows, soil: rows.map(() => 0), isOnGround: false, wall }
}

function listLines({ length, metres }: { length: number; metres: number }): Line[] {
  const size = Math.min(metres, (length * widest) / rim[rim.length - 1].inward)
  const near = rim.map(({ inward, out, rise }) => ({ at: (inward * size) / length, out: -out, rise }))
  const start = near[near.length - 1].at
  const count = Math.min(Math.ceil(((1 - start * 2) * length) / pace.metres), pace.most)
  const between = Array.from({ length: count - 1 }, (_, i) => ({ at: start + ((1 - start * 2) * (i + 1)) / count, out: 0, rise: 1 }))
  return [...near, ...between, ...near.map(({ at, out, rise }) => ({ at: 1 - at, out: -out, rise })).reverse()]
}
