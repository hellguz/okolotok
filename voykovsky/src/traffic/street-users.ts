import type { Lane } from '../people/street-traffic'
import type { TramPlace } from '../trams/moves/tram-traffic'

/** Everyone else that cars look out for */
export interface StreetUsers {
  /** People on each crossing of walk-network.json, and those who want to go over it */
  walking: ArrayLike<number>
  waiting: ArrayLike<number>
  /** Metres to the nearest person in a lane */
  findRoomAhead: (lane: Lane) => number
  /** Where the visitor stands */
  viewer: { x: number; y: number; z: number }
  /** Writes the trams as they will be some seconds ahead and returns their number */
  readTrams: (request: { ahead: number; out: TramPlace[] }) => number
}
