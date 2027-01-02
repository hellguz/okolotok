import { Color } from 'three/webgpu'
import type { Point3, Spot } from './spot'

const wood = new Color('#6f5a42')
const dark = new Color('#26312c')
const orange = new Color('#d9781f')
const red = new Color('#c2342c')
const blue = new Color('#2c4f9c')
const spiralSteps = 36

/** Three wooden posts with bars, a spiral and orange panels, and low hoops beside them, photo 516243856216369 */
export function addClimbingFrame(spot: Spot) {
  for (const u of [-1.5, 0, 1.5]) spot.box({ material: 'metal', min: [u - 0.06, -0.3, -0.06], max: [u + 0.06, 2.35, 0.06], colour: wood })
  for (const [y, w] of [[2.25, -0.35], [2.25, 0.35], [1, 0]]) spot.tube({ material: 'metal', path: [[y > 2 ? -2.1 : 0, y, w], [1.5, y, w]], radii: [0.02, 0.02], sides: 5, colour: dark })
  for (const u of [-1.5, 1.5]) spot.slab({ material: 'metal', outline: [[u - 0.3, 2.3], [u, 1.72], [u + 0.3, 2.3]], from: 0.07, to: 0.1, colour: orange })
  spot.tube({ material: 'metal', path: [[-2.1, -0.1, 0], [-2.1, 2.25, 0]], radii: [0.025, 0.025], sides: 5, colour: dark })
  const spiral = Array.from({ length: spiralSteps + 1 }, (_, i): Point3 => [-2.1 + Math.cos(i * 0.5) * 0.35, 0.15 + (i / spiralSteps) * 2.1, Math.sin(i * 0.5) * 0.35])
  spot.tube({ material: 'metal', path: spiral, radii: spiral.map(() => 0.018), sides: 4, colour: dark })
  for (const [u, colour] of [[3.4, red], [4.1, blue], [4.8, blue]] as const) spot.tube({ material: 'metal', path: [[u, -0.1, -0.5], [u, 0.85, -0.5], [u, 0.85, 0.5], [u, -0.1, 0.5]], radii: [0.025, 0.025, 0.025, 0.025], sides: 5, colour })
}
