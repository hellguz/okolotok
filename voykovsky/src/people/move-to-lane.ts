import type { TramDoor } from './street-traffic'

/** Metres from the middle of a wide door to the middle of each lane */
const aside = 0.55

/** Moves the way through a wide door of the metro to its right side as seen by those who go in (side 1) or come out (side -1), so that both pass each other */
export function moveToLane(door: TramDoor, side: 1 | -1) {
  const dx = door.insideX - door.x
  const dz = door.insideZ - door.z
  const shift = (side * aside) / Math.max(Math.hypot(dx, dz), 0.1)
  door.x -= dz * shift
  door.insideX -= dz * shift
  door.z += dx * shift
  door.insideZ += dx * shift
}
