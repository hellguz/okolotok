import type { TrackSpot } from './trace-tracks'
import { wayStep, type Way } from './track-path'

/** Top of a rail above the ground, and metres between the two spots whose height was read, as in world/street/add-tracks.ts */
const railTop = 0.011
const railDistance = 1.54
/** Metres before and after a place whose height counts for the springs */
const springs = 1.75

/** Samples of a way through the spots of the drawn rails. Between them it follows their curve, at most 1 cm beside their straight pieces */
export function createWay(spots: TrackSpot[]): Way {
  const along = [0]
  for (let i = 1; i < spots.length; i++) along.push(along[i - 1] + Math.hypot(spots[i].x - spots[i - 1].x, spots[i].z - spots[i - 1].z))
  const count = Math.floor(along[along.length - 1] / wayStep) + 1
  const [xs, ys, zs, leans, wires] = Array.from({ length: 5 }, () => new Float32Array(count))
  let i = 1
  for (let k = 0; k < count; k++) {
    while (i < spots.length - 1 && along[i] < k * wayStep) i++
    const [a, b] = [spots[i - 1], spots[i]]
    const t = Math.min((k * wayStep - along[i - 1]) / (along[i] - along[i - 1]), 1)
    xs[k] = bend({ spots, along, i, t, axis: 'x' })
    zs[k] = bend({ spots, along, i, t, axis: 'z' })
    const [left, right] = [a.left + (b.left - a.left) * t, a.right + (b.right - a.right) * t]
    ys[k] = (left + right) / 2 + railTop
    leans[k] = Math.atan2(left - right, railDistance)
    wires[k] = a.wire + (b.wire - a.wire) * t
  }
  return { xs, ys, zs, leans, wires, softYs: evenOut(ys), softLeans: evenOut(leans) }
}

/** Mean over the metres before and after each sample, twice, so that nothing has a corner */
function evenOut(values: Float32Array) {
  const reach = Math.round(springs / 2 / wayStep)
  let even = values
  for (let pass = 0; pass < 2; pass++) {
    const from = even
    even = from.map((_, i) => {
      const width = Math.min(reach, i, from.length - 1 - i)
      let sum = 0
      for (let k = i - width; k <= i + width; k++) sum += from[k]
      return sum / (2 * width + 1)
    })
  }
  return even
}

/** Curve through the points that heads at each of them from the one before to the one after */
function bend({ spots, along, i, t, axis }: { spots: TrackSpot[]; along: number[]; i: number; t: number; axis: 'x' | 'z' }) {
  const [a, b] = [spots[i - 1][axis], spots[i][axis]]
  const length = along[i] - along[i - 1]
  const slope = (b - a) / length
  const start = i > 1 ? blend({ slope, length, other: (a - spots[i - 2][axis]) / (along[i - 1] - along[i - 2]), otherLength: along[i - 1] - along[i - 2] }) : slope
  const end = i < spots.length - 1 ? blend({ slope, length, other: (spots[i + 1][axis] - b) / (along[i + 1] - along[i]), otherLength: along[i + 1] - along[i] }) : slope
  const s = 1 - t
  return a * s * s * (1 + 2 * t) + b * t * t * (1 + 2 * s) + (start * s * s * t - end * t * t * s) * length
}

/** The nearer neighbour counts more */
function blend({ slope, length, other, otherLength }: { slope: number; length: number; other: number; otherLength: number }) {
  return (slope * otherLength + other * length) / (length + otherLength)
}
