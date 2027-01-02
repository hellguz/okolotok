import type { Lane, PeopleAround, Walker } from './people-around'
import type { RunningTram } from './running-trams'
import type { RailPlace } from './track-path'

/** Metres by which the way may bend away from a straight lane, step in which that is looked for, and most lanes of one look */
const bend = { most: 0.6, step: 2, lanes: 6 }
/** Metres by which a lane is narrower than the tram: people add 0.35 m of air on each side, a tram on rails needs less, and still less when it creeps past somebody. Least leaves only those between the rails */
const narrower = { usual: 0.2, less: 0.32, least: 1 }
/** Metres times radius by which the bodies cut a curve */
const cut = 9
/** Metres that a tram looks further than it needs for braking */
const more = 8

/** Looks along the way of a tram for somebody who is on it, in straight lanes that follow its curves */
export class LaneWatch {
  people: PeopleAround | undefined = undefined
  visitor: Walker | undefined = undefined
  private readonly lane: Lane = { x: 0, z: 0, heading: 0, halfWidth: 0, reach: 0 }
  private readonly place: RailPlace = { x: 0, y: 0, z: 0, lean: 0, wire: 0, softY: 0, softLean: 0 }

  /** Metres from the nose to the first person on the way; Infinity if it is free as far as the tram needs to stop */
  findRoom({ tram: { path, type, moment, speed }, brake, care }: { tram: RunningTram; brake: number; care: keyof typeof narrower }) {
    if (!this.people && !this.visitor) return Infinity
    const { lane, place } = this
    const nose = moment.metres + type.length / 2
    const end = Math.min(nose + (Math.max(speed, 2) ** 2) / (2 * brake) + more, path.length)
    let from = nose
    for (let i = 0; i < bend.lanes && from < end; i++) {
      path.place(from, place)
      lane.x = place.x
      lane.z = place.z
      const heading = path.heading({ metres: from + 1, reach: 1 })
      lane.heading = heading + Math.PI / 2
      let reach = Math.min(bend.step, end - from)
      while (from + reach < end) {
        path.place(from + reach + bend.step, place)
        if (Math.abs((place.z - lane.z) * Math.cos(heading) - (place.x - lane.x) * Math.sin(heading)) > bend.most) break
        reach += bend.step
      }
      lane.reach = reach
      const turn = path.heading({ metres: from + 5, reach: 1 }) - heading
      const swing = care === 'least' ? 0 : (cut * Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))) / 4
      lane.halfWidth = type.width / 2 - narrower[care] + swing
      const room = Math.min(this.people ? this.people.findRoomAhead(lane) : Infinity, this.findVisitor())
      if (room < Infinity) return from - nose + room
      from += reach
    }
    return Infinity
  }

  private findVisitor() {
    const { lane, visitor } = this
    if (!visitor?.isWalking) return Infinity
    const [x, z] = [visitor.x - lane.x, visitor.z - lane.z]
    const [east, south] = [Math.sin(lane.heading), -Math.cos(lane.heading)]
    const along = x * east + z * south
    return along >= 0 && along <= lane.reach && Math.abs(z * east - x * south) < lane.halfWidth + 0.4 ? along : Infinity
  }
}
