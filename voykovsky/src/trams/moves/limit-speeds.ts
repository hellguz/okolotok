import { slowPlaces } from './route-list'
import type { RailPlace, TrackPath } from './track-path'

/** Metres per second in the open and on snow or ice; pull to the side in metres per second squared that passengers bear standing */
const fastest = { dry: 13.9, slippery: 9.7 }
const sidePull = { dry: 0.65, slippery: 0.45 }
/** Even the tightest curve is passed at this */
const slowest = 2.8
/** Metres before and after a place between which its curve is measured */
const reach = 3

/** The highest speed at every sample of the way for the middle of a tram; its nose has to be slow already and its tail still */
export function limitSpeeds({ path, length, isSlippery }: { path: TrackPath; length: number; isSlippery: boolean }) {
  const condition = isSlippery ? 'slippery' : 'dry'
  const own = new Float32Array(path.count)
  const place: RailPlace = { x: 0, y: 0, z: 0, lean: 0, wire: 0, softY: 0, softLean: 0 }
  for (let i = 0; i < path.count; i++) {
    const metres = i * path.step
    const turn = path.heading({ metres: metres + reach / 2, reach: reach / 2 }) - path.heading({ metres: metres - reach / 2, reach: reach / 2 })
    const bend = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) / reach
    path.place(metres, place)
    own[i] = Math.min(fastest[condition], Math.max(Math.sqrt(sidePull[condition] / Math.max(bend, 1e-6)), slowest), findSlowPlace({ place, isSlippery }))
  }
  return spread({ own, reach: Math.round(length / 2 / path.step) })
}

function findSlowPlace({ place, isSlippery }: { place: RailPlace; isSlippery: boolean }) {
  let least = Infinity
  for (const { at: [x, z], radius, speed } of slowPlaces) if (Math.hypot(place.x - x, place.z - z) < radius) least = Math.min(least, speed)
  return isSlippery ? least * 0.85 : least
}

/** The least value within reach of every sample */
function spread({ own, reach }: { own: Float32Array; reach: number }) {
  const least = new Float32Array(own.length)
  // samples that may still become the least, their values rising
  const queue = new Int32Array(own.length)
  let [head, tail] = [0, 0]
  for (let i = 0; i < own.length + reach; i++) {
    if (i < own.length) {
      while (tail > head && own[queue[tail - 1]] >= own[i]) tail--
      queue[tail++] = i
    }
    while (queue[head] < i - 2 * reach) head++
    if (i >= reach) least[i - reach] = own[queue[head]]
  }
  return least
}
