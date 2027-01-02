import { Color, Vector3 } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import type { CableDetail } from './wall-detail'

const steps = 6
const radius = 0.008

/** Loose cable that sags between its hooks */
export function addCable({ job: { face, layers: { metal } }, item: { path, sag, colour } }: { job: FacadeJob; item: CableDetail }) {
  const spots = path.map(([u, y, d]) => face.point(u, y, d))
  const line = spots.flatMap((spot, i) => i === 0 ? [spot] : Array.from({ length: steps }, (_, k) => {
    const t = (k + 1) / steps
    return spots[i - 1].clone().lerp(spot, t).add(new Vector3(0, -4 * sag * t * (1 - t), 0))
  }))
  metal.tube({ path: line, radii: line.map(() => radius), sides: 4, colour: new Color(colour) })
}
