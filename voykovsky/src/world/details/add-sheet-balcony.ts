import { Color } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import type { BalconyDetail } from './wall-detail'

const steel = new Color('#5b5f63')
const lineHeight = 1.75

/** Concrete slab that gets thinner towards its edge, with sheet panels on a steel frame, and washing lines above */
export function addSheetBalcony({ job: { face, layers: { metal, plaster }, traces, soiling }, item: { at: [a, b], y, d, front, sides, slab, height } }: { job: FacadeJob; item: BalconyDetail }) {
  const cement = new Color(slab)
  const [thin, thick] = [y - 0.09, y - 0.27]
  traces.addShelter([[a, 0], [b, 0], [b, d], [a, d]].map(([u, out]) => face.point(u, thin - 0.01, out)))
  traces.addStain({ a: face.point(a, y, d), b: face.point(b, y, d), down: 0.35, side: 0.1, strength: 0.7 * soiling, ends: 0.8 })
  face.box({ builder: plaster, min: [a, thin, 0], max: [b, y, d], colour: cement })
  plaster.quad(face.point(a, thick, 0), face.point(b, thick, 0), face.point(b, thin, d), face.point(a, thin, d), [0, 0, b - a, d], cement)
  for (const u of [a, b]) plaster.triangle(face.point(u, thick, 0), face.point(u, thin, d), face.point(u, thin, 0), cement, [0, thick, d, thin, 0, thin])
  face.box({ builder: metal, min: [a, y + 0.08, d - 0.04], max: [b, y + height, d], colour: new Color(front), hasBack: true })
  for (const u of [a, b - 0.03]) face.box({ builder: metal, min: [u, y + 0.08, 0], max: [u + 0.03, y + height, d - 0.04], colour: new Color(sides) })
  face.box({ builder: metal, min: [a - 0.01, y + height, d - 0.05], max: [b + 0.01, y + height + 0.04, d + 0.01], colour: steel, hasBack: true })
  for (const u of [a + 0.02, b - 0.02]) {
    metal.tube({ path: [face.point(u, y, d - 0.12), face.point(u, y + lineHeight, d - 0.12)], radii: [0.012, 0.012], sides: 4, colour: steel })
    metal.tube({ path: [face.point(u, y + lineHeight, d - 0.12), face.point(u, y + lineHeight, 0)], radii: [0.01, 0.01], sides: 4, colour: steel })
  }
}
