import { Color } from 'three/webgpu'
import { addBracket } from '../add-bracket'
import type { FacadeJob } from '../facade-job'
import { addGlazing } from './add-glazing'
import type { ConsoleBalconyDetail } from './wall-detail'

const slab = 0.2
const wallThickness = 0.09

/** Old stone balcony on scrolled consoles with a solid parapet, open or glazed in the way its household chose */
export function addConsoleBalcony({ job, item }: { job: FacadeJob; item: ConsoleBalconyDetail }) {
  const { face, layers, traces, soiling } = job
  const { at: [a, b], y, d, height, layer = 'plaster', consoles, glazed } = item
  const stone = new Color(item.stone)
  const paint = new Color(item.colour)
  const top = y + height
  face.box({ builder: layers.plaster, min: [a, y - slab, 0], max: [b, y, d], colour: stone })
  // two mouldings under the slab
  face.box({ builder: layers.plaster, min: [a + 0.07, y - slab - 0.09, 0], max: [b - 0.07, y - slab, d - 0.07], colour: stone })
  face.box({ builder: layers.plaster, min: [a - 0.04, y - 0.07, 0], max: [b + 0.04, y, d + 0.04], colour: stone })
  for (let i = 0; i < consoles; i++) {
    const u = consoles === 1 ? (a + b) / 2 : a + 0.42 + ((b - a - 0.84) * i) / (consoles - 1)
    addBracket({ builder: layers.plaster, face, u, y: y - slab - 0.09, size: [consoles === 1 ? (b - a) * 0.55 : 0.34, 0.95, d - 0.14], colour: stone })
  }
  const inner = d - wallThickness
  face.box({ builder: layers[layer], min: [a, y, inner], max: [b, top, d], colour: paint, hasBack: true })
  for (const u of [a, b - wallThickness]) face.box({ builder: layers[layer], min: [u, y, 0], max: [u + wallThickness, top, inner], colour: paint, hasBack: true })
  face.box({ builder: layers.plaster, min: [a - 0.03, top, inner - 0.03], max: [b + 0.03, top + 0.06, d + 0.03], colour: stone, hasBack: true })
  traces.addShelter([[a, 0], [b, 0], [b, d], [a, d]].map(([u, out]) => face.point(u, y - slab, out)))
  traces.addStain({ a: face.point(a, y, d), b: face.point(b, y, d), down: 0.9, side: 0.1, strength: 0.55 * soiling, ends: 0.5 })
  if (glazed) addGlazing({ job, item: { kind: 'glazing', at: [a, b], y: [top + 0.06, top + 0.06 + glazed.height], d, age: glazed.age, roof: glazed.roof } })
}
