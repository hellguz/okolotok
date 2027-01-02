import { Color } from 'three/webgpu'
import { addEntranceLamp } from './add-entrance-lamp'
import { addEntranceDetails } from './add-entrance-details'
import { addWindowUnit } from './add-window-unit'
import type { FacadeJob } from './facade-job'

const doorColour = new Color('#3d302a')
const concrete = new Color('#a9a69e')
const cement = new Color('#b5b1a7')
const canopyColour = new Color('#77706a')
const pale = new Color('#d9d9d4')

/** Two leaves in a finished hole, a step, a canopy and the notice board of the stairwell */
export function addDoor({ job, rect: [u0, u1, y0, y1], ground }: { job: FacadeJob; rect: number[]; ground: number }) {
  const { layers, building, face, shops, random, side } = job
  const lintel = Math.min(y0 + 2.08, y1)
  const middle = (u0 + u1) / 2
  const paint = side?.door ?? building.look?.door
  const leaf = paint ? new Color(paint) : doorColour
  for (const [a, b] of [[u0 + 0.05, middle - 0.01], [middle + 0.01, u1 - 0.05]]) face.box({ builder: layers.metal, min: [a, y0, -0.18], max: [b, lintel, -0.12], colour: leaf })
  for (const u of [u0, u1 - 0.05]) face.box({ builder: layers.plaster, min: [u, y0, -0.2], max: [u + 0.05, y1, 0], colour: job.accent })
  face.box({ builder: layers.metal, min: [middle + 0.06, y0 + 0.9, -0.12], max: [middle + 0.1, y0 + 1.25, -0.07], colour: pale })
  if (y1 > lintel + 0.1) addWindowUnit({ layers, face, rect: [u0 + 0.05, u1 - 0.05, lintel, y1], d: -0.17, type: 'plain', age: 'brown', room: 'stairs', seed: random() })
  face.box({ builder: layers.plaster, min: [u0 - 0.4, ground - 0.6, 0], max: [u1 + 0.4, y0, 1.1], colour: concrete })
  const hasCanopy = building.style !== 'stalinist' || !shops.length
  addEntranceLamp({ job, u: middle, y: y1 - 0.18 > lintel ? y1 - 0.18 : y1 - 0.1, d: 0.02, floor: y0, depth: 1.1, wall: building.style === 'stalinist' ? job.accent : new Color(side?.base ?? side?.wall ?? building.wall), canopy: hasCanopy ? [u0 - 0.35, u1 + 0.35, ...(side?.canopy ? [y1 + 0.6, y1 - 0.15] : [y1 + 0.17, y1 + 0.17])] : undefined })
  if (!hasCanopy) {
    for (const u of [u0 - 0.35, u1]) face.box({ builder: layers.plaster, min: [u, y0, 0], max: [u + 0.35, y1, 0.16], colour: job.accent })
    face.box({ builder: layers.plaster, min: [u0 - 0.5, y1, 0], max: [u1 + 0.5, y1 + 0.35, 0.28], colour: job.accent })
    return
  }
  if (side?.cellar) addCellarLid({ job, u: u1 + 0.6, ground, colour: new Color(side.cellar) })
  if (side?.canopy) addSheetRoof({ job, rect: [u0 - 0.25, u1 + 0.25, y1 - 0.15], colour: new Color(side.canopy) })
  else addCanopy({ job, rect: [u0 - 0.35, u1 + 0.35, y1 + 0.05], isSteel: random() < 0.55 })
  if (building.levels < 3 || !(side?.notices || building.look)) return
  addEntranceDetails({ job, rect: [u0, u1, y0, y1], seed: random() })
}

/** Steep painted sheet on a light steel frame */
function addSheetRoof({ job: { layers: { metal }, face }, rect: [u0, u1, y], colour }: { job: FacadeJob; rect: number[]; colour: Color }) {
  const [rise, out] = [0.75, 1.05]
  const [a, b, c, d] = [face.point(u0, y, out), face.point(u1, y, out), face.point(u1, y + rise, 0), face.point(u0, y + rise, 0)]
  metal.quad(a, b, c, d, [0, 0, u1 - u0, 1.3], colour)
  metal.quad(b, a, d, c, [0, 0, u1 - u0, 1.3], colour)
  face.box({ builder: metal, min: [u0, y - 0.05, out - 0.02], max: [u1, y + 0.01, out + 0.01], colour, hasBack: true })
  for (const u of [u0 + 0.05, u1 - 0.05]) for (const [from, to] of [[y - 0.35, y - 0.02], [y - 0.02, y - 0.02]]) metal.tube({ path: [face.point(u, from, 0.02), face.point(u, to, out)], radii: [0.018, 0.018], sides: 4, colour })
}

/** Low sheet-covered slope over a cellar entrance along the wall */
function addCellarLid({ job: { layers: { plaster, metal }, face }, u, ground, colour }: { job: FacadeJob; u: number; ground: number; colour: Color }) {
  const [length, out, high, low] = [3.4, 1.5, 0.62, 0.16]
  if (u + length > face.length) return
  const top = [[u, out, low], [u + length, out, high], [u + length, 0, high], [u, 0, low]].map(([at, d, y]) => face.point(at, ground + y, d))
  const foot = [[u, out], [u + length, out], [u + length, 0], [u, 0]].map(([at, d]) => face.point(at, ground - 0.5, d))
  metal.quad(top[0], top[1], top[2], top[3], [0, 0, length, out], colour)
  plaster.quad(foot[0], foot[1], top[1], top[0], [0, 0, length, high], colour)
  plaster.quad(foot[1], foot[2], top[2], top[1], [0, 0, out, high], colour)
  plaster.quad(foot[3], foot[0], top[0], top[3], [0, 0, out, low], colour)
}

/** Concrete slab, or a thin steel roof on two struts */
function addCanopy({ job: { layers, face }, rect: [u0, u1, y], isSteel }: { job: FacadeJob; rect: number[]; isSteel: boolean }) {
  if (!isSteel) return face.box({ builder: layers.plaster, min: [u0, y, 0], max: [u1, y + 0.12, 1.25], colour: cement })
  face.box({ builder: layers.metal, min: [u0, y + 0.02, 0], max: [u1, y + 0.07, 1.2], colour: canopyColour })
  face.box({ builder: layers.metal, min: [u0, y - 0.06, 1.16], max: [u1, y + 0.02, 1.2], colour: canopyColour })
  for (const u of [u0 + 0.12, u1 - 0.12]) layers.metal.tube({ path: [face.point(u, y - 0.6, 0.02), face.point(u, y + 0.02, 1.05)], radii: [0.02, 0.02], sides: 4, colour: canopyColour })
}
