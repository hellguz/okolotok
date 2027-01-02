import { Color } from 'three/webgpu'
import { addReveal } from './add-reveal'
import { addSkin } from './add-skin'
import { addWindowUnit } from './add-window-unit'
import type { GlassEntrance, Point2 } from './area'
import type { FacadeJob, Finish } from './facade-job'
import { groundAt } from './ground-at'

const [rise, going, landing, canopyLift] = [0.145, 0.4, 1.8, 0.45]
/** Wall left on both sides between the frame and the next bays */
const margin = 0.15
/** Shares of the opening: where the upright bars stand and how high the crossbar is */
const bars = { uprights: [0, 0.34, 0.505, 0.665, 0.82, 1], cross: 0.72 }
const white = new Color('#d9dbdb')
const concrete = new Color('#a29c92')
const worn = new Color('#918b81')
const steel = new Color('#b4b7b8')
const dark = new Color('#2c3032')

/** Wide glazed entrance of a shop: a hinged door, panes and a sliding pair in white frames, concrete steps, a ramp with steel rails and a glass canopy on rods */
export function addGlassEntrance({ job, entrance, finish, top }: { job: FacadeJob; entrance: GlassEntrance; finish: Finish; top: number }) {
  const { face, layers } = job
  const { width, height, steps, canopy } = entrance
  const middle = face.length * entrance.at
  const ground = groundAt(job, middle)
  const floor = ground + steps * rise
  const [u0, u1, head] = [middle - width / 2, middle + width / 2, floor + height]
  for (const rect of [[u0 - margin, u0, ground - 1, top], [u1, u1 + margin, ground - 1, top], [u0, u1, head, top]]) addSkin({ job, skin: finish.baseSkin, rect, colour: finish.base, width })
  addReveal({ job, rect: [u0, u1, floor, head], depth: 0.2, colour: finish.base })
  addGlazing({ job, rect: [u0, u1, floor, head] })
  addSteps({ job, entrance, middle, ground, floor })
  if (entrance.ramp) addRamp({ job, span: entrance.ramp.map((u) => middle + u), ground, floor })
  for (const u of [u0 - 0.32, u1 + 0.34]) addBin({ job, u, floor })
  // panes of clear glass would need their own blending, so only the edge, the rods and the lamps are there
  const y = head + canopyLift
  for (const d of [0.03, canopy]) face.box({ builder: layers.metal, min: [u0 - 0.5, y - 0.012, d - 0.03], max: [u1 + 0.5, y + 0.012, d], colour: steel, hasBack: true })
  for (let i = 0; i < 4; i++) {
    const u = u0 - 0.3 + ((width + 0.6) * i) / 3
    face.box({ builder: layers.metal, min: [u - 0.02, y - 0.03, 0], max: [u + 0.02, y - 0.012, canopy], colour: steel })
    layers.metal.tube({ path: [face.point(u, y, canopy - 0.12), face.point(u, y + 1.05, 0)], radii: [0.01, 0.01], sides: 4, colour: steel })
    face.box({ builder: layers.metal, min: [u - 0.11, y - 0.24, 0.1], max: [u + 0.11, y - 0.13, 0.3], colour: white, hasBack: true })
  }
}

function addGlazing({ job: { layers, face }, rect: [u0, u1, low, high] }: { job: FacadeJob; rect: number[] }) {
  const { uprights, cross } = bars
  const cells = uprights.slice(1).flatMap((end, i) => [[uprights[i], end, 0, cross], [uprights[i], end, cross, 1]])
  addWindowUnit({ layers, face, rect: [u0, u1, low, high], d: -0.14, type: 'shopfront', age: 'steel', room: 'shop', seed: 0.37, colour: white, cells })
  const at = (share: number) => u0 + (u1 - u0) * share
  const middle = low + 0.62
  // the hinged door has a thick leaf, a middle rail and a narrow side pane; bright metal lines the whole hole
  const doorEnd = at(uprights[1]) - 0.28
  const pieces = [
    [u0 + 0.05, u0 + 0.16, low, low + 2.12], [doorEnd - 0.05, doorEnd + 0.08, low, low + 2.12], [u0 + 0.05, at(uprights[1]) - 0.03, middle - 0.05, middle + 0.05],
    [u0 + 0.05, at(uprights[1]) - 0.03, low, low + 0.13], [u0 + 0.05, at(uprights[1]) - 0.03, low + 2.04, low + 2.12],
  ]
  for (const [a, b, y0, y1] of pieces) face.box({ builder: layers.frame, min: [a, y0, -0.14], max: [b, y1, -0.055], colour: white })
  for (const [a, b, y0, y1] of [[u0, u0 + 0.05, low, high], [u1 - 0.05, u1, low, high], [u0, u1, high - 0.05, high]]) face.box({ builder: layers.metal, min: [a, y0, -0.14], max: [b, y1, 0.03], colour: steel })
  layers.metal.tube({ path: [[0.85, -0.05], [0.88, 0.02], [1.22, 0.02], [1.25, -0.05]].map(([y, d]) => face.point(doorEnd, low + y, d)), radii: [0.014, 0.014, 0.014, 0.014], sides: 5, colour: steel })
}

/** Landing along the wall and the steps in front of it */
function addSteps({ job: { layers: { stone }, face }, entrance: { steps, flight, ramp }, middle, ground, floor }: { job: FacadeJob; entrance: GlassEntrance; middle: number; ground: number; floor: number }) {
  const [from, to] = [Math.max(middle + flight[0], 0), Math.min(middle + flight[1], face.length)]
  for (let i = 0; i < steps; i++) {
    const [y, out] = [floor - i * rise, landing + i * going]
    face.box({ builder: stone, min: [from, ground - 0.5, 0], max: [to, y - 0.03, out - 0.015], colour: worn })
    face.box({ builder: stone, min: [from, y - 0.03, 0], max: [to, y, out], colour: concrete })
  }
  if (ramp) face.box({ builder: stone, min: [to, ground - 0.5, 0], max: [face.length, floor, landing - 0.3], colour: concrete })
}

/** Slab that falls from the landing away from the wall, with two rails on each side */
function addRamp({ job, span: [u0, u1], ground, floor }: { job: FacadeJob; span: number[]; ground: number; floor: number }) {
  const { face, layers: { stone } } = job
  const [near, far] = [landing - 0.3, landing + 1.5]
  const uv = [0, 0, u1 - u0, far - near]
  stone.quad(face.point(u0, ground + 0.02, far), face.point(u1, ground + 0.02, far), face.point(u1, floor, near), face.point(u0, floor, near), uv, concrete)
  stone.quad(face.point(u0, ground - 0.5, near), face.point(u0, ground - 0.5, far), face.point(u0, ground + 0.02, far), face.point(u0, floor, near), uv, worn)
  stone.quad(face.point(u1, ground - 0.5, far), face.point(u1, ground - 0.5, near), face.point(u1, floor, near), face.point(u1, ground + 0.02, far), uv, worn)
  stone.quad(face.point(u0, ground - 0.5, far), face.point(u1, ground - 0.5, far), face.point(u1, ground + 0.02, far), face.point(u0, ground + 0.02, far), uv, worn)
  for (const u of [u0 + 0.06, u1 - 0.06]) addRail({ job, u, spots: [[near - 0.35, floor], [near, floor], [far - 0.2, ground + 0.06]] })
  // a shorter one leads down the steps beside the ramp
  addRail({ job, u: u0 - 0.2, spots: [[landing - 0.4, floor], [landing, floor], [landing + going * 2, ground + rise]] })
}

/** Two rails joined by a round end, on posts */
function addRail({ job: { face, layers: { metal } }, u, spots }: { job: FacadeJob; u: number; spots: Point2[] }) {
  const [first, last] = [spots[0], spots[spots.length - 1]]
  const [upper, lower] = [0.9, 0.62]
  const loop: Point2[] = [...spots.map(([d, y]): Point2 => [d, y + upper]), [last[0] + 0.18, last[1] + upper - 0.13], [last[0] + 0.18, last[1] + lower - 0.03], ...spots.toReversed().map(([d, y]): Point2 => [d, y + lower])]
  metal.tube({ path: loop.map(([d, y]) => face.point(u, y, d)), radii: loop.map(() => 0.022), sides: 6, colour: steel })
  for (const [d, y] of [first, spots[1], [(spots[1][0] + last[0]) / 2, (spots[1][1] + last[1]) / 2], last]) metal.tube({ path: [face.point(u, y - 0.05, d), face.point(u, y + upper, d)], radii: [0.019, 0.019], sides: 6, colour: steel })
}

/** Round steel bin with a slot under its lid */
function addBin({ job: { face, layers: { metal } }, u, floor }: { job: FacadeJob; u: number; floor: number }) {
  const [low, slot, lid] = [floor + 0.02, floor + 0.6, floor + 0.74]
  for (const [from, to, radius, colour] of [[low, slot, 0.17, steel], [slot, lid, 0.15, dark], [lid, lid + 0.08, 0.175, steel]] satisfies [number, number, number, Color][]) metal.tube({ path: [face.point(u, from, 0.35), face.point(u, to, 0.35), face.point(u, to + 0.004, 0.35)], radii: [radius, radius, 0.005], sides: 10, colour })
}
