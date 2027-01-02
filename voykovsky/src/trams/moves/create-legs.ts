import { limitSpeeds } from './limit-speeds'
import type { RouteStop } from './route-list'
import { pace, type Leg } from './run-times'
import type { TrackPath } from './track-path'

/** Metres per second squared of getting away and braking for a stop; the 71-931M can do 0.8 and more */
const gain = { dry: 0.85, slippery: 0.55 }
const brake = { dry: 0.95, slippery: 0.6 }
/** Above this speed the motors, not the passengers, set the limit */
const fullPull = 6.5
/** Places are evened out over this many samples to both sides, so that no pull or braking begins with a jerk */
const softness = 2

/** The legs of a tram of some length over a way */
export function createLegs({ path, stops, length, isSlippery }: { path: TrackPath; stops: RouteStop[]; length: number; isSlippery: boolean }): Leg[] {
  const limits = limitSpeeds({ path, length, isSlippery })
  let after = 0
  const places = stops.map(({ at: [x, z], past }) => {
    after = path.find({ x, z, after })
    return after + past - length / 2
  })
  const ends = [length / 2, ...places, path.length - length / 2]
  const condition = isSlippery ? 'slippery' : 'dry'
  return ends.slice(1).map((to, i) => createLeg({ limits, step: path.step, from: ends[i], to, isEntry: i === 0, isExit: i === ends.length - 2, gain: gain[condition], brake: brake[condition] }))
}

function createLeg({ limits, step, from, to, isEntry, isExit, gain, brake }: { limits: Float32Array; step: number; from: number; to: number; isEntry: boolean; isExit: boolean; gain: number; brake: number }): Leg {
  if (to - from < 1) throw new Error(`The stops at ${from} and ${to} m lie too close together`)
  const count = Math.ceil((to - from) / step)
  const size = (to - from) / count
  // speed at every step of the way: what the way allows, then what pulling allows, then what braking allows
  const speeds = new Float64Array(count + 1)
  for (let i = 0; i <= count; i++) speeds[i] = limits[Math.min(Math.round((from + i * size) / step), limits.length - 1)]
  if (!isEntry) speeds[0] = 0
  if (!isExit) speeds[count] = 0
  for (let i = 1; i <= count; i++) speeds[i] = Math.min(speeds[i], Math.sqrt(speeds[i - 1] ** 2 + 2 * size * gain * Math.min(fullPull / Math.max(speeds[i - 1], 0.1), 1)))
  for (let i = count - 1; i >= 0; i--) speeds[i] = Math.min(speeds[i], Math.sqrt(speeds[i + 1] ** 2 + 2 * size * brake))
  const times = new Float64Array(count + 1)
  for (let i = 1; i <= count; i++) times[i] = times[i - 1] + (2 * size) / (speeds[i - 1] + speeds[i])
  const total = Math.ceil(times[count] / pace)
  const reach = softness * 2
  // some samples more at both ends, where the places run on with the speed there
  const raw = new Float64Array(total + 1 + reach * 2)
  let i = 1
  for (let k = 0; k < raw.length; k++) {
    const time = ((k - reach) * times[count]) / total
    if (time <= 0) raw[k] = from + time * speeds[0]
    else if (time >= times[count]) raw[k] = to + (time - times[count]) * speeds[count]
    else {
      while (times[i] < time) i++
      const span = times[i] - times[i - 1]
      const pull = (speeds[i] - speeds[i - 1]) / span
      const since = time - times[i - 1]
      raw[k] = from + (i - 1) * size + speeds[i - 1] * since + (pull * since * since) / 2
    }
  }
  const places = Float32Array.from(evenOut(evenOut(raw)))
  return { from, to, duration: (places.length - 1) * pace, places }
}

/** Mean of the neighbours; beyond the ends everything runs on as it began */
function evenOut(values: Float64Array) {
  const last = values.length - 1
  return values.map((_, i) => {
    let sum = 0
    for (let k = i - softness; k <= i + softness; k++) {
      if (k < 0) sum += values[0] + (values[1] - values[0]) * k
      else if (k > last) sum += values[last] + (values[last] - values[last - 1]) * (k - last)
      else sum += values[k]
    }
    return sum / (2 * softness + 1)
  })
}
