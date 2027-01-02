import { Color } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import { scatter } from '../scatter'
import type { LedgeDetail } from './wall-detail'

/** Longest piece of one quad along the wall */
const piece = 3
const unevenPiece = 0.3

/** Plinth or string course with any profile */
export function addLedge({ job: { face, layers }, item: { at: [from, to], profile, gaps = [], mitred, uneven = 0, colour, layer = 'plaster' } }: { job: FacadeJob; item: LedgeDetail }) {
  const paint = new Color(colour)
  const cuts = [...gaps].sort((a, b) => a[0] - b[0])
  const starts = [from, ...cuts.map((gap) => gap[1])]
  const ends = [...cuts.map((gap) => gap[0]), to]
  starts.forEach((start, i) => {
    const end = ends[i]
    if (end <= start) return
    const count = Math.ceil((end - start) / (uneven ? unevenPiece : piece))
    const points = [...profile].reverse().map(([y, d], row) => Array.from({ length: count + 1 }, (_, k) => {
      // the foot stays in the ground and the top on the wall
      const shift = d > 0 && row > 0 ? uneven * (scatter(k + i * 31, 5) - 0.5) + uneven * 0.6 * (scatter(k + i * 31, row) - 0.5) : 0
      const reach = (mitred === 'left' && k === 0 && i === 0 ? -d : 0) + (mitred === 'right' && k === count && i === ends.length - 1 ? d : 0)
      return face.point(start + ((end - start) * k) / count + reach, y + shift, d + shift * 0.6)
    }))
    layers[layer].grid({ points, colour: paint })
    // closed ends beside a gap
    for (const [u, isOpen] of [[start, mitred === 'left' && i === 0], [end, mitred === 'right' && i === ends.length - 1]] satisfies [number, boolean][]) {
      if (isOpen) continue
      for (let k = 1; k < profile.length; k++) {
        const [[y, d], [z, e]] = [profile[k - 1], profile[k]]
        layers[layer].quad(face.point(u, z, 0), face.point(u, z, e), face.point(u, y, d), face.point(u, y, 0), [0, z, e, y], paint)
      }
    }
  })
}
