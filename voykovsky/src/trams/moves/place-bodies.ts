import { findOrigin } from './find-origin'
import type { RailPlace, TrackPath } from './track-path'
import type { TramType } from './tram-type'

/** Where the bone of a body is and how it is turned: yaw as rotation.y of three, pitch upwards in front, lean to the right; and the metres of the way that it rests on */
export interface BodyPlace { x: number; y: number; z: number; yaw: number; pitch: number; lean: number; rest: number }

/** How often a hung body looks for the place of its bogie, which gets a third of a millimetre close */
const looks = 3
const first: RailPlace = { x: 0, y: 0, z: 0, lean: 0, wire: 0, softY: 0, softLean: 0 }
const second: RailPlace = { ...first }

/** Lays the bodies of a tram on its way, whose middle is at the given metres: the first one on two places, the others from their joint to their bogie */
export function placeBodies({ type, path, metres, out }: { type: TramType; path: TrackPath; metres: number; out: BodyPlace[] }) {
  for (let i = 0; i < type.bodies.length; i++) {
    const { rests, hangs } = type.bodies[i]
    const place = out[i]
    if (rests) {
      path.place(metres + rests[0], first)
      path.place(metres + rests[1], second)
      place.x = (first.x + second.x) / 2
      place.y = (first.softY + second.softY) / 2
      place.z = (first.z + second.z) / 2
      place.lean = (first.softLean + second.softLean) / 2
      place.rest = metres + (rests[0] + rests[1]) / 2
      turn({ place, east: first.x - second.x, up: first.softY - second.softY, south: first.z - second.z })
    } else if (hangs) hang({ type, path, metres, place, hangs, parent: out[hangs.on] })
    else throw new Error(`The body ${type.bodies[i].bone} rests on nothing`)
  }
}

function hang({ type, path, metres, place, hangs, parent }: { type: TramType; path: TrackPath; metres: number; place: BodyPlace; hangs: { on: number; at: number; rest: number }; parent: BodyPlace }) {
  const reach = hangs.at - findOrigin(type.bodies[hangs.on])
  const flat = Math.cos(parent.pitch) * reach
  place.x = parent.x + Math.cos(parent.yaw) * flat
  place.y = parent.y + Math.sin(parent.pitch) * reach
  place.z = parent.z - Math.sin(parent.yaw) * flat
  const side = Math.sign(hangs.rest - hangs.at)
  const wanted = Math.abs(hangs.rest - hangs.at)
  place.rest = metres + hangs.rest
  for (let look = 0; look < looks; look++) {
    path.place(place.rest, first)
    place.rest += side * (wanted - Math.hypot(first.x - place.x, first.softY - place.y, first.z - place.z))
  }
  path.place(place.rest, first)
  place.lean = first.softLean
  turn({ place, east: (first.x - place.x) * side, up: (first.softY - place.y) * side, south: (first.z - place.z) * side })
}

function turn({ place, east, up, south }: { place: BodyPlace; east: number; up: number; south: number }) {
  place.yaw = Math.atan2(-south, east)
  place.pitch = Math.atan2(up, Math.hypot(east, south))
}
