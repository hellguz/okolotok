import { Color } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import type { BarsDetail } from './wall-detail'

/** Posts and rails of welded steel */
export function addBars({ job: { face, layers }, item: { lines, size, colour, layer = 'metal' } }: { job: FacadeJob; item: BarsDetail }) {
  const paint = new Color(colour)
  // a bar with four sides is as wide as the root of two radii
  const radius = size / Math.SQRT2
  for (const [u, y, d, v, z, e] of lines) layers[layer].tube({ path: [face.point(u, y, d), face.point(v, z, e)], radii: [radius, radius], sides: 4, colour: paint })
}
