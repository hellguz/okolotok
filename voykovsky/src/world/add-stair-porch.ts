import { Color } from 'three/webgpu'
import type { StairPorch } from './area'
import type { FacadeJob } from './facade-job'
import { groundAt } from './ground-at'

const [rise, going, landing, recess] = [0.16, 0.3, 0.9, 0.12]
const railing = new Color('#26282a')
const shade = new Color('#6f6a5e')
const leaf = new Color('#dfe0dc')
const glass = new Color('#3d4548')
const soil = new Color('#4d4334')

/** Straight flight from the street up to a white door in a shaded niche, with railings and low planters along the wall */
export function addStairPorch({ job, porch: { at, width, steps, colour, planters } }: { job: FacadeJob; porch: StairPorch }) {
  const { face, layers: { metal, plaster, stone }, side } = job
  const middle = face.length * at
  const [u0, u1] = [middle - width / 2, middle + width / 2]
  const ground = groundAt(job, middle)
  const floor = ground + steps * rise
  const paint = new Color(colour)
  const out = landing + (steps - 1) * going
  for (let i = 0; i < steps; i++) face.box({ builder: stone, min: [u0, ground - 0.4, 0], max: [u1, floor - i * rise, landing + i * going], colour: paint })
  face.box({ builder: plaster, min: [u0, floor, 0], max: [u1, floor + 2.7, recess], colour: shade })
  for (const u of [u0 - 0.22, u1]) face.box({ builder: plaster, min: [u, floor, 0], max: [u + 0.22, floor + 2.7, 0.45], colour: new Color(side?.wall ?? colour) })
  face.box({ builder: metal, min: [middle - 0.5, floor, recess], max: [middle + 0.5, floor + 2.1, recess + 0.05], colour: leaf })
  face.box({ builder: metal, min: [middle - 0.3, floor + 1, recess + 0.05], max: [middle + 0.3, floor + 1.85, recess + 0.07], colour: glass })
  for (const u of [u0 + 0.05, u1 - 0.05]) addRailing({ job, u, ground, floor, out })
  for (const [from, to] of planters) {
    const [a, b] = [Math.max(from, 0), Math.min(to, face.length)]
    face.box({ builder: plaster, min: [a, ground - 0.4, 0], max: [b, ground + 0.8, out * 0.7], colour: paint })
    face.box({ builder: plaster, min: [a + 0.12, ground + 0.8, 0.02], max: [b - 0.12, ground + 0.83, out * 0.7 - 0.12], colour: soil })
  }
}

/** Two rails and upright bars that follow the flight */
function addRailing({ job: { face, layers: { metal } }, u, ground, floor, out }: { job: FacadeJob; u: number; ground: number; floor: number; out: number }) {
  const slope = (floor - ground - rise) / (out - landing)
  for (const lift of [0.5, 0.95]) metal.tube({ path: [face.point(u, floor + lift, recess), face.point(u, floor + lift, landing), face.point(u, ground + rise + lift, out)], radii: [0.022, 0.022, 0.022], sides: 5, colour: railing })
  for (let d = 0.3; d < out; d += going * 1.5) {
    const foot = floor - Math.max(d - landing, 0) * slope
    metal.tube({ path: [face.point(u, foot - 0.1, d), face.point(u, foot + 0.95, d)], radii: [0.013, 0.013], sides: 4, colour: railing })
  }
}
