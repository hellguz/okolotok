import type { Wall } from './list-walls'

/** Metres in front of a wall and behind it within which the picture of the ground also shows what is below the house, and how far that reaches around its ends */
const blurred = { front: 0.75, behind: 1.5, end: 0.3 }

/** The nearest place in front of walls where the picture of the ground shows the ground alone */
export function moveFromWalls({ walls, x, z }: { walls: Wall[]; x: number; z: number }) {
  const place = { x, z }
  for (const { from: [a, b], to: [c, d] } of walls) {
    const length = Math.hypot(c - a, d - b) || 1
    const [u, w] = [(c - a) / length, (d - b) / length]
    const along = (place.x - a) * u + (place.z - b) * w
    // the house lies to the right
    const away = (place.x - a) * w - (place.z - b) * u
    if (along < -blurred.end || along > length + blurred.end || away < -blurred.behind || away >= blurred.front) continue
    place.x += w * (blurred.front - away)
    place.z -= u * (blurred.front - away)
  }
  return place
}
