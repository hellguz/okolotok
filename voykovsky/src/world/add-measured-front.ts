import { Color } from 'three/webgpu'
import type { Face } from '../geometry/face'
import { addGalleryShell } from './add-gallery-shell'
import { addLattice } from './add-lattice'
import { addReveal } from './add-reveal'
import { addShutter } from './add-shutter'
import { addSkin } from './add-skin'
import { addWindowUnit } from './add-window-unit'
import type { FacadeJob, FacadePlan, Finish } from './facade-job'
import { findTrade } from './find-trade'
import { groundAt } from './ground-at'
import type { FrontHole, FrontPanel, MeasuredFront } from './measured-front'
import { pickWindowSeed } from './pick-window-seed'
import { scatter } from './scatter'
import { standOut } from './stand-out'

/** Sill of a door that has none on photos */
const doorSill = 0.12
/** The plinth ends this far below the floor of an opening; in one plane the two would flicker */
const plinthSink = 0.01
const depth = 0.22
const glassDepth = -0.15
const recessDepth = 1.3
const concrete = new Color('#a9a69e')
const pale = new Color('#d9d9d4')
const barColour = '#4b4540'
/** Height of a step and how far each one reaches out */
const [riser, tread] = [0.16, 0.3]

interface Hole extends FrontHole { u0: number; u1: number; low: number; high: number; ground: number; base: number }
interface Front { job: FacadeJob; front: MeasuredFront; holes: Hole[]; cuts: number[][]; top: number }

/** Ground floor with every door, window and coloured field where photos show it */
export function addMeasuredFront({ job: wallJob, front, plan, finish }: { job: FacadeJob; front: MeasuredFront; plan: FacadePlan; finish: Finish }) {
  const { gallery } = front
  const job = gallery ? { ...wallJob, face: standOut({ face: wallJob.face, depth: gallery.depth }) } : wallJob
  const { face } = job
  const top = front.top === undefined ? plan.shopTop : Math.min(groundAt(job, face.length / 2) + front.top, plan.shopTop)
  const holes = front.holes.map((hole) => placeHole({ job, front, hole, top })).sort((a, b) => a.u0 - b.u0)
  const cuts = [...holes.map(({ u0, u1, low, high }) => [u0, u1, low, high]), ...wallJob.openings.map(({ u0, u1, top: high }) => [u0, u1, -Infinity, high])].sort((a, b) => a[0] - b[0])
  const placed: Front = { job, front, holes, cuts, top }
  addWall(placed)
  for (const panel of front.panels) addPanel({ placed, panel })
  for (const [i, hole] of holes.entries()) addHole({ placed, hole, seed: scatter(i + job.building.id % 997, 5) })
  if (gallery) {
    addGalleryShell({ job: wallJob, depth: gallery.depth, top, roof: new Color(gallery.roof), plinth: new Color(front.plinth.colour), frame: new Color(front.frame) })
    if (top < plan.shopTop) addSkin({ job: wallJob, skin: finish.skin, rect: [0, face.length, top, plan.shopTop], colour: finish.wall, width: face.length })
  }
  if (!job.signWall) return
  Object.assign(job.signWall, { face, top: Math.max(top, job.signWall.top), bandLow: top - 1.2, bandHigh: top, isMeasured: true, level: front.isLevel ? groundAt(job, face.length / 2) : undefined, panels: front.panels.map((panel) => spanOf({ job, front, panel, top })) })
}

function placeHole({ job, front, hole, top }: { job: FacadeJob; front: MeasuredFront; hole: FrontHole; top: number }): Hole {
  const { face } = job
  const [u0, u1] = [face.length - hole.at[1], face.length - hole.at[0]]
  if (u1 - u0 < 0.3 || u0 < -0.01 || u1 > face.length + 0.01) throw new Error(`Opening at ${hole.at.join(' to ')} m does not fit on building ${job.building.id}`)
  const ground = groundAt(job, (u0 + u1) / 2)
  const base = levelOf({ job, front, u: (u0 + u1) / 2 })
  const [sill, head] = hole.y
  return { ...hole, u0, u1, ground, base, low: sill === null ? ground + doorSill : base + sill, high: Math.min(base + head, top - 0.05) }
}

/** Pavement from which the heights at one place count */
function levelOf({ job, front, u }: { job: FacadeJob; front: MeasuredFront; u: number }) {
  return groundAt(job, front.isLevel ? job.face.length / 2 : u)
}

/** Wall and plinth between, below and above the openings; the plinth steps with the pavement */
function addWall({ job, front, holes, cuts, top }: Front) {
  const { face, layers } = job
  const [wall, plinth] = [new Color(front.wall), new Color(front.plinth.colour)]
  for (const [u0, u1] of slices({ from: 0, to: face.length, cuts })) {
    const ground = groundAt(job, (u0 + u1) / 2)
    const foot = Math.max(groundAt(job, u0), groundAt(job, u1), ground) + front.plinth.height
    for (const [low, high] of freeHeights({ u0, u1, low: ground - 1, high: top, cuts })) {
      if (low < foot) face.box({ builder: layers.plinth, min: [u0, low, -depth], max: [u1, Math.min(foot, high - plinthSink), 0.06], colour: plinth })
      addSkin({ job, skin: front.skin, rect: [u0, u1, Math.max(low, foot), high], colour: wall, width: face.length })
    }
  }
  for (const { u0, u1, low, high, frame, kind } of holes) addReveal({ job, rect: [u0, u1, low, high], depth: kind === 'recess' ? recessDepth : depth, colour: kind === 'recess' ? new Color(frame ?? front.frame) : wall })
}

function spanOf({ job, front, panel, top }: { job: FacadeJob; front: MeasuredFront; panel: FrontPanel; top: number }) {
  const [u0, u1] = [job.face.length - panel.at[1], job.face.length - panel.at[0]]
  const base = levelOf({ job, front, u: (u0 + u1) / 2 })
  // what starts at the pavement goes down to the foundation
  return { u0, u1, low: base + (panel.y[0] > 0 ? panel.y[0] : -1.5), high: Math.min(base + panel.y[1], top), depth: panel.depth ?? 0.03 }
}

function addPanel({ placed: { job, front, cuts, top }, panel }: { placed: Front; panel: FrontPanel }) {
  const { layers, face } = job
  const { u0, u1, low, high, depth: out } = spanOf({ job, front, panel, top })
  const colour = new Color(panel.colour)
  for (const [from, to] of slices({ from: u0, to: u1, cuts })) for (const [y0, y1] of freeHeights({ u0: from, u1: to, low, high, cuts })) face.box({ builder: layers[panel.skin ?? 'plaster'], min: [from, y0, 0], max: [to, y1, out], colour })
}

/** Upright strips that are cut at the edges of all openings */
function slices({ from, to, cuts }: { from: number; to: number; cuts: number[][] }) {
  const edges = [from, ...cuts.flatMap(([u0, u1]) => [u0, u1]).filter((u) => u > from + 0.005 && u < to - 0.005), to].sort((a, b) => a - b)
  return edges.slice(1).map((edge, i) => [edges[i], edge]).filter(([a, b]) => b - a > 0.005)
}

/** What the openings leave of a strip, from low to high */
function freeHeights({ u0, u1, low, high, cuts }: { u0: number; u1: number; low: number; high: number; cuts: number[][] }) {
  const middle = (u0 + u1) / 2
  const inside = cuts.filter(([a, b]) => middle > a && middle < b).sort((a, b) => a[2] - b[2])
  const starts = [low, ...inside.map(([, , , y1]) => Math.max(y1, low))]
  return starts.map((start, i) => [start, Math.min(inside[i]?.[2] ?? high, high)]).filter(([a, b]) => b - a > 0.005)
}

function addHole({ placed: { job, front }, hole, seed }: { placed: Front; hole: Hole; seed: number }) {
  const { face, layers } = job
  const { u0, u1, low, high, ground, kind, portal, canopy, film } = hole
  const rect = [u0, u1, low, high]
  const colour = new Color(hole.frame ?? front.frame)
  const isDoor = kind === 'door' || kind === 'leaf' || kind === 'recess'
  if (!hole.isHome) job.signWall?.fronts.push({ u0, u1, low, high, isDoor, glass: glassDepth, isShut: kind === 'gate' || kind === 'board' || kind === 'leaf' })
  if (kind === 'gate') {
    face.box({ builder: layers.metal, min: [u0, low, -depth], max: [u1, high, -0.06], colour })
    addShutter({ builder: layers.metal, face, rect, closed: 1, colour })
  } else if (kind === 'board') face.box({ builder: layers.metal, min: [u0, low, -depth], max: [u1, high, -0.04], colour })
  else if (kind === 'leaf') addLeaves({ job, rect, colour })
  else addGlass({ job, hole, colour, seed })
  if (film) face.panel({ builder: layers.metal, rect: [u0 + 0.06, u1 - 0.06, low + 0.06, low + (high - low) * film.share], d: glassDepth + 0.02, uv: [0, 0, 1, 1], colour: new Color(film.colour) })
  if (hole.hasBars) addLattice({ job, rect, kind: 'bars', colour: new Color(barColour) })
  if (portal) addFrame({ job, hole, portal })
  if (canopy) addCanopy({ job, hole, canopy })
  if (isDoor) addSteps({ face, job, rect: [u0 - 0.25, u1 + 0.25, ground, low] })
}

function addGlass({ job, hole: { u0, u1, low, high, kind, panes, isHome }, colour, seed }: { job: FacadeJob; hole: Hole; colour: Color; seed: number }) {
  const { layers, face } = job
  const middle = (u0 + u1) / 2
  const back = kind === 'recess' ? -recessDepth + 0.05 : glassDepth
  const look = { layers, face, d: back, age: 'steel', room: isHome ? 'stairs' : 'shop', colour } satisfies Partial<Parameters<typeof addWindowUnit>[0]>
  const pick = (isGlassDoor: boolean) => (isHome ? seed : pickWindowSeed({ wall: job.signWall, u: middle, seed, isDoor: isGlassDoor }))
  const display = isHome ? undefined : findTrade({ wall: job.signWall, u: middle })?.display
  if (kind === 'window') return addWindowUnit({ ...look, rect: [u0, u1, low, high], type: 'shopfront', seed: pick(false), panes, display })
  // a glazed door stands between fixed panes when the opening is wide
  const half = Math.min((u1 - u0) / 2, u1 - u0 > 1.9 ? 0.55 : 0.95)
  const [a, b] = [middle - half, middle + half]
  for (const [from, to] of [[u0, a], [b, u1]]) if (to - from > 0.2) addWindowUnit({ ...look, rect: [from, to, low, high], type: 'shopfront', seed: pick(false), display })
  addWindowUnit({ ...look, rect: [a, b, low, high], type: 'door', seed: pick(true), panes })
  face.box({ builder: layers.metal, min: [middle + 0.08, low + 0.8, back + 0.05], max: [middle + 0.11, low + 1.4, back + 0.09], colour: pale })
}

/** Solid door in one or two leaves with raised fields */
function addLeaves({ job: { face, layers: { metal: builder } }, rect: [u0, u1, low, high], colour }: { job: FacadeJob; rect: number[]; colour: Color }) {
  const count = u1 - u0 > 1.15 ? 2 : 1
  const width = (u1 - u0) / count
  const raised = colour.clone().multiplyScalar(1.12)
  for (let i = 0; i < count; i++) {
    const from = u0 + i * width
    face.box({ builder, min: [from + 0.01, low, -depth], max: [from + width - 0.01, high, -0.12], colour })
    for (const [y0, y1] of [[0.08, 0.36], [0.42, 0.68], [0.74, 0.94]]) face.box({ builder, min: [from + 0.12, low + (high - low) * y0, -0.12], max: [from + width - 0.12, low + (high - low) * y1, -0.1], colour: raised })
  }
  face.box({ builder, min: [u0 + width - 0.14, low + 0.95, -0.12], max: [u0 + width - 0.1, low + 1.15, -0.06], colour: pale })
}

function addFrame({ job: { face, layers: { plaster: builder } }, hole: { u0, u1, low, high, ground, base }, portal: { colour, wide, high: tall } }: { job: FacadeJob; hole: Hole; portal: NonNullable<FrontHole['portal']> }) {
  const paint = new Color(colour)
  const lintel = base + tall
  for (const [a, b] of [[u0 - wide, u0], [u1, u1 + wide]]) face.box({ builder, min: [a, ground - 0.5, 0], max: [b, lintel, 0.12], colour: paint })
  face.box({ builder, min: [u0, Math.max(high, low), 0], max: [u1, lintel, 0.12], colour: paint })
  face.box({ builder, min: [u0 - wide - 0.1, lintel, 0], max: [u1 + wide + 0.1, lintel + 0.1, 0.24], colour: paint })
  face.box({ builder, min: [u0 - wide - 0.16, lintel + 0.1, 0], max: [u1 + wide + 0.16, lintel + 0.17, 0.32], colour: paint })
}

function addCanopy({ job: { face, layers: { metal, glass } }, hole: { u0, u1, base }, canopy: { kind, colour, y, depth: out } }: { job: FacadeJob; hole: Hole; canopy: NonNullable<FrontHole['canopy']> }) {
  const paint = new Color(colour)
  const [from, to, front, back] = [u0 - 0.4, u1 + 0.4, base + y, base + y + out * 0.35]
  const corners = [face.point(from, front, out), face.point(to, front, out), face.point(to, back, 0.02), face.point(from, back, 0.02)]
  const under = corners.map((corner) => corner.clone().setY(corner.y - 0.02))
  const builder = kind === 'glass' ? glass : metal
  builder.quad(corners[0], corners[1], corners[2], corners[3], [0, 0, 1, 1], paint)
  builder.quad(under[1], under[0], under[3], under[2], [0, 0, 1, 1], paint)
  face.box({ builder: metal, min: [from, front - 0.05, out - 0.03], max: [to, front + 0.02, out + 0.01], colour: paint, hasBack: true })
  for (const u of [from + 0.05, (from + to) / 2, to - 0.05]) metal.tube({ path: [face.point(u, back, 0.02), face.point(u, front, out)], radii: [0.022, 0.022], sides: 4, colour: paint })
  for (const u of [from + 0.05, to - 0.05]) metal.tube({ path: [face.point(u, front - 0.45, 0.02), face.point(u, front, out)], radii: [0.018, 0.018], sides: 4, colour: paint })
}

/** As many steps as the door sill needs */
function addSteps({ face, job: { layers: { plaster: builder } }, rect: [u0, u1, ground, low] }: { face: Face; job: FacadeJob; rect: number[] }) {
  const count = Math.max(Math.round((low - ground) / riser), 1)
  const height = (low - ground) / count
  for (let i = 0; i < count; i++) face.box({ builder, min: [u0 - i * tread, ground - 0.5, 0], max: [u1 + i * tread, low - i * height, 0.9 + i * tread], colour: concrete })
}
