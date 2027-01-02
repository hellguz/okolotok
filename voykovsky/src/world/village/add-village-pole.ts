import { Color } from 'three/webgpu'
import type { Point3, Spot } from '../street/spot'

const wood = new Color('#6f655a')
const concrete = new Color('#a29f97')
const steel = new Color('#7f8486')
const porcelain = new Color('#d8d6cd')
const lampGrey = new Color('#9da2a4')

/** Pole of a village power line; wires fasten at 7.9 m, 0.25 and 0.65 to both sides. Design 1 also carries a street lamp, design 2 a strut for the end of a line */
export function addVillagePole({ spot, isWooden, design }: { spot: Spot; isWooden: boolean; design: number }) {
  if (isWooden) {
    // the wooden pole is tied to a concrete stub, which does not rot
    spot.box({ material: 'wornConcrete', min: [-0.09, -0.5, -0.29], max: [0.09, 2.1, -0.11], colour: concrete })
    spot.tube({ material: 'timber', path: [[0, 0.25, 0], [0.02, 4.5, 0], [0, 8.4, 0], [0, 8.42, 0]], radii: [0.125, 0.11, 0.09, 0.001], sides: 10, colour: wood })
    for (const y of [0.75, 0.79, 0.83, 1.7, 1.74, 1.78]) spot.box({ material: 'metal', min: [-0.135, y, -0.3], max: [0.135, y + 0.012, 0.135], colour: steel })
  } else {
    const [low, high] = [[0.13, 0.1], [0.085, 0.07]]
    const ring = [[1, 1], [1, -1], [-1, -1], [-1, 1]]
    ring.forEach(([s, t], i) => {
      const [p, q] = ring[(i + 1) % 4]
      const corners: [Point3, Point3, Point3, Point3] = [[s * low[0], -0.3, t * low[1]], [p * low[0], -0.3, q * low[1]], [p * high[0], 8.6, q * high[1]], [s * high[0], 8.6, t * high[1]]]
      spot.quad({ material: 'wornConcrete', corners, colour: concrete })
    })
    spot.box({ material: 'wornConcrete', min: [-0.085, 8.58, -0.07], max: [0.085, 8.61, 0.07], colour: concrete })
  }
  spot.box({ material: isWooden ? 'timber' : 'metal', min: [-0.8, 7.62, 0.07], max: [0.8, 7.7, 0.14], colour: isWooden ? wood : steel })
  for (const side of [-1, 1]) spot.tube({ material: 'metal', path: [[side * 0.55, 7.63, 0.1], [0, 7.15, 0.1]], radii: [0.012, 0.012], sides: 4, colour: steel })
  for (const u of [-0.65, -0.25, 0.25, 0.65]) {
    spot.tube({ material: 'metal', path: [[u, 7.6, 0.105], [u, 7.8, 0.105]], radii: [0.011, 0.011], sides: 5, colour: steel })
    spot.turned({ material: 'metal', at: [u, 0.105], profile: [[7.76, 0.045], [7.81, 0.05], [7.83, 0.035], [7.88, 0.038], [7.92, 0.005]], sides: 8, colour: porcelain })
  }
  // telephone and internet cables hang lower
  spot.box({ material: 'metal', min: [-0.16, 6.1, -0.13], max: [0.16, 6.14, 0.13], colour: steel })
  if (design === 1) {
    spot.tube({ material: 'metal', path: [[0, 6.7, 0.1], [0, 7.1, 0.7], [0, 7.2, 1.35]], radii: [0.022, 0.022, 0.022], sides: 6, colour: steel })
    spot.skin({ material: 'metal', points: [[[0.12, 7.16, 1.2], [0.12, 7.16, 1.75]], [[0, 7.27, 1.2], [0, 7.22, 1.78]], [[-0.12, 7.16, 1.2], [-0.12, 7.16, 1.75]]].map((row) => row.toReversed().map(([u, y, w]): Point3 => [u, y, w])), colour: lampGrey })
    spot.box({ material: 'metal', min: [-0.1, 7.13, 1.22], max: [0.1, 7.16, 1.72], colour: porcelain })
  }
  if (design === 2) spot.tube({ material: isWooden ? 'timber' : 'wornConcrete', path: [[0, -0.3, -2.4], [0, 6.9, -0.08]], radii: [0.11, 0.085], sides: isWooden ? 9 : 4, colour: isWooden ? wood : concrete })
}
