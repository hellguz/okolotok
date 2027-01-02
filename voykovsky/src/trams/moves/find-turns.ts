import { junctions } from './route-list'
import type { RailPlace, TrackPath } from './track-path'

/** Part of a way on which a tram shows that it turns off; side is 1 to the right */
export interface Turn { from: number; to: number; side: number }

/** Metres before a junction at which the lamp begins to blink, and the least turn that counts */
const [before, least] = [25, (35 * Math.PI) / 180]

/** Where the trams of a way show that they turn off */
export function findTurns(path: TrackPath): Turn[] {
  const place: RailPlace = { x: 0, y: 0, z: 0, lean: 0, wire: 0, softY: 0, softLean: 0 }
  return junctions.flatMap(({ at: [x, z], radius }) => {
    const turns: Turn[] = []
    let from = -1
    for (let metres = 0; metres <= path.length; metres++) {
      path.place(metres, place)
      const isInside = Math.hypot(place.x - x, place.z - z) < radius
      if (isInside && from < 0) from = metres
      if (isInside || from < 0) continue
      const change = path.heading({ metres, reach: 1 }) - path.heading({ metres: from, reach: 1 })
      const turn = Math.atan2(Math.sin(change), Math.cos(change))
      if (Math.abs(turn) > least) turns.push({ from: from - before, to: metres, side: Math.sign(turn) })
      from = -1
    }
    return turns
  })
}
