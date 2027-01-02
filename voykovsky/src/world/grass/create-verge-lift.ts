import { DataTexture, LinearFilter, RedFormat, type Node } from 'three/webgpu'
import { float, texture, vec2 } from 'three/tsl'
import type { Area, Point2 } from '../area'
import { curbHalf, kerbHeight, verge } from '../kerb-height'

/** Metres between two values, and the height that is stored as 1 */
const [lift, most] = [0.4, 0.25]
/** On the road side the slope goes on for this many metres, so that values between the two sides stay right */
const beyond = 0.8

interface Picture { data: Uint8Array; columns: number; rows: number; halfX: number; halfZ: number }

/** Makes a picture of how far lawns rise above the ground behind kerbs, as createVerges() in create-ground.ts draws them, and returns how to read it at a place on the map */
export function createVergeLift({ area }: { area: Area }) {
  const { halfX, halfZ } = area
  const [columns, rows] = [halfX, halfZ].map((size) => Math.round((size * 2) / lift) + 1)
  const picture = { data: new Uint8Array(columns * rows), columns, rows, halfX, halfZ }
  // the lawn side comes first, the road side only fills what is left
  for (const isLawn of [true, false]) for (const points of area.curbs) for (let i = 1; i < points.length; i++) addSlope({ area, picture, a: points[i - 1], b: points[i], isLawn })
  const map = new DataTexture(picture.data, columns, rows, RedFormat)
  map.minFilter = LinearFilter
  map.magFilter = LinearFilter
  map.unpackAlignment = 1
  map.needsUpdate = true
  return (at: Node<'vec2'>): Node<'float'> => texture(map, at.add(vec2(halfX, halfZ)).div(lift).add(0.5).div(vec2(columns, rows))).level(float(0)).r.mul(most)
}

function addSlope({ area, picture: { data, columns, rows, halfX, halfZ }, a, b, isLawn }: { area: Area; picture: Picture; a: Point2; b: Point2; isLawn: boolean }) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  if (length < 0.001) return
  const [dx, dz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
  const room = verge.width + lift
  const [west, east] = [Math.min(a[0], b[0]) - room, Math.max(a[0], b[0]) + room].map((x) => Math.min(Math.max(Math.round((x + halfX) / lift), 0), columns - 1))
  const [north, south] = [Math.min(a[1], b[1]) - room, Math.max(a[1], b[1]) + room].map((z) => Math.min(Math.max(Math.round((z + halfZ) / lift), 0), rows - 1))
  for (let row = north; row <= south; row++) {
    for (let column = west; column <= east; column++) {
      const [x, z] = [column * lift - halfX - a[0], row * lift - halfZ - a[1]]
      const [along, aside] = [x * dx + z * dz, x * dz - z * dx]
      if (along < -lift || along > length + lift || aside > verge.width || aside < -beyond || isLawn !== aside > 0) continue
      const near = Math.min(Math.max(along, 0), length)
      const top = kerbHeight(area, [a[0] + dx * near, a[1] + dz * near]) - verge.below
      const height = top + ((aside - curbHalf) / (verge.width - curbHalf)) * (verge.end - top)
      const value = Math.round(Math.min(Math.max(height / most, 0), 1) * 255)
      const i = row * columns + column
      if (isLawn ? value > data[i] : data[i] === 0) data[i] = value
    }
  }
}
