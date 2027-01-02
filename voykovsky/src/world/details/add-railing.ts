import { Color } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import type { RailingDetail } from './wall-detail'

/** Railing with upright bars that may climb with a stair */
export function addRailing({ job: { face, layers: { metal } }, item: { corners, pitch, size, colour } }: { job: FacadeJob; item: RailingDetail }) {
  const [a, b, c, d] = corners.map(([u, y, out]) => face.point(u, y, out))
  const paint = new Color(colour)
  for (const [from, to] of [[a, b], [d, c]]) metal.tube({ path: [from, to], radii: [size, size], sides: 4, colour: paint })
  const count = Math.max(Math.round(a.distanceTo(b) / pitch), 1)
  for (let i = 0; i <= count; i++) metal.tube({ path: [a.clone().lerp(b, i / count), d.clone().lerp(c, i / count)], radii: [size * 0.6, size * 0.6], sides: 4, colour: paint })
}
