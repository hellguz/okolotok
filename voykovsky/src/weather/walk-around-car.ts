import type { Box3 } from 'three/webgpu'

/** Metres from the outline of a car at which points lie evenly around it, radius of the corners of the outline and how much rounder they get per metre outside of it */
const even = 0.45
const corner = { radius: 0.3, rounder: 1.5 }

/** Point on a rounded outline around a car in its own metres; end is 1 at its front, -1 at its rear and 0 beside it, aside goes from -1 on the left to 1 on the right */
export function walkAroundCar({ box: { min, max }, share, out }: { box: Box3; share: number; out: number }) {
  const [halfLong, halfWide] = [(max.x - min.x) / 2, (max.z - min.z) / 2]
  const { part, turn } = findPart({ halfLong, halfWide, share })
  const [long, wide] = [Math.max(halfLong + out, 0.05), Math.max(halfWide + out, 0.02)]
  const radius = findRadius({ wide, out })
  // the front, the corner and the side of a quarter, mirrored to the other three
  const [ahead, right] = [Math.cos(share * Math.PI * 2) < 0 ? -1 : 1, Math.sin(share * Math.PI * 2) < 0 ? -1 : 1]
  const x = part === 'side' ? (long - radius) * turn : long - radius + radius * (part === 'front' ? 1 : Math.cos(turn))
  const z = part === 'front' ? (wide - radius) * turn : wide - radius + radius * (part === 'side' ? 1 : Math.sin(turn))
  return { x: (max.x + min.x) / 2 + ahead * x, z: right * z, end: ahead * Math.max(x / long - 0.75, 0) * 4, aside: (right * z) / wide }
}

/** In which part of a quarter of the outline a point lies: its share of the front or the side, or its angle in the corner */
function findPart({ halfLong, halfWide, share }: { halfLong: number; halfWide: number; share: number }): { part: 'front' | 'corner' | 'side'; turn: number } {
  const radius = findRadius({ wide: halfWide + even, out: even })
  const [front, arc, side] = [halfWide + even - radius, (radius * Math.PI) / 2, halfLong + even - radius]
  const quarter = (share * 4) % 2
  const metres = (quarter < 1 ? quarter : 2 - quarter) * (front + arc + side)
  if (metres < front) return { part: 'front', turn: metres / front }
  if (metres < front + arc) return { part: 'corner', turn: (metres - front) / radius }
  return { part: 'side', turn: 1 - (metres - front - arc) / side }
}

function findRadius({ wide, out }: { wide: number; out: number }) {
  return Math.min(corner.radius + Math.max(out, 0) * corner.rounder, wide * 0.9)
}
