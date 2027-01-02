import { Color } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import type { LanternDetail } from './wall-detail'

const glass = new Color('#8f938f')
/** How much narrower the housing is at its back */
const taper = 0.62
const bar = 0.012

/** Small floodlight tilted to the ground: a tapered housing in a U-shaped bracket */
export function addLantern({ job: { face, layers: { metal } }, item: { at: [u, y, d], size: [width, height, depth], colour } }: { job: FacadeJob; item: LanternDetail }) {
  const paint = new Color(colour)
  const wasFine = metal.isFine
  metal.isFine = true
  // rings from the back to the glass: share of the width, middle and half height, distance
  const rings = [[0.35, 0.1, 0.2, 0.25], [taper, 0.08, 0.36, 0.42], [1, -0.04, 0.5, 0.86], [1, -0.08, 0.5, 1]].map(([w, up, half, out]) =>
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([side, end]) => face.point(u + (side * w * width) / 2, y + (up + end * half) * height, d + (out - (end > 0 ? 0 : 0.18)) * depth)))
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < 4; k++) {
    const next = (k + 1) % 4
    metal.quad(rings[i - 1][k], rings[i - 1][next], rings[i][next], rings[i][k], [0, 0, width, depth], paint)
  }
  const [a, b, c, e] = rings[3]
  metal.quad(a, b, c, e, [0, 0, width, height], paint)
  const middle = a.clone().add(b).add(c).add(e).divideScalar(4)
  const [p, q, r, s] = rings[3].map((spot) => spot.clone().lerp(middle, 0.16).addScaledVector(face.out, 0.002))
  metal.quad(p, q, r, s, [0, 0, width, height], glass)
  for (const side of [-1, 1]) metal.tube({ path: [face.point(u + side * width * 0.2, y + height * 0.62, d), face.point(u + side * width * 0.56, y + height * 0.62, d + depth * 0.5), face.point(u + side * width * 0.56, y, d + depth * 0.62)], radii: [bar, bar, bar], sides: 4, colour: paint })
  face.box({ builder: metal, min: [u - width * 0.28, y + height * 0.5, d], max: [u + width * 0.28, y + height * 0.74, d + 0.015], colour: paint })
  metal.isFine = wasFine
}
