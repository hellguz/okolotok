import { peopleSettings } from './people-settings'
import type { TramDoor } from './street-traffic'
import type { WalkSpace } from './walk-space'

/** Shares of the way from inside to the door; beyond 1 lies the place beside it */
const farthest = 2.6
const stride = 0.15

/** How often the way from inside to the door has to be gone until there is room and a straight way to where people wait, or -1 */
export function findTramStep({ space, door, waits }: { space: WalkSpace; door: TramDoor; waits: number[][] }) {
  const { room } = peopleSettings.body
  for (let reach = 1; reach < farthest; reach += stride) {
    const x = door.insideX + (door.x - door.insideX) * reach
    const z = door.insideZ + (door.z - door.insideZ) * reach
    if (space.room(0, x, z) < room || space.crossingAt(x, z) >= 0) continue
    if (waits.some((wait) => space.isStraight(0, x, z, wait[0], wait[1], room, -1, -1))) return reach
  }
  return -1
}
