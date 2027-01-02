import { Color } from 'three/webgpu'
import { scatter } from '../scatter'
import { extrude } from './extrude'
import type { WindowField, WindowPiece, WindowStyle } from './landmark'
import type { LandmarkJob, Paint } from './landmark-job'
import { packRoom } from '../pack-room'
import { pickPaint } from './pick-paint'
import { sweep } from './sweep'

/** How far frame, leaves and bars stand in front of the glass */
const [frameDepth, leafDepth, barDepth] = [0.07, 0.05, 0.025]
const arcSteps = 16

interface Pane { job: LandmarkJob; style: WindowStyle; d: number }

/** Window or glazed door from its style: fields of leaves with bars from the sill up and a fan in an arched head */
export function addGlazing({ job, piece: { rect: [u0, u1, y0, y1], d, style: name, rise = 0 } }: { job: LandmarkJob; piece: WindowPiece }) {
  const style = job.landmark.windows[name]
  if (!style) throw new Error(`${job.landmark.id} has no window ${name}`)
  const pane = { job, style, d }
  const spring = y1 - rise
  addGlass({ pane, rect: [u0, u1, y0, y1], rise })
  const paint = pickPaint(job, style.finish)
  const toPoint = (u: number, y: number, h: number) => job.face.point(u, y, h)
  sweep({ ...paint, path: traceHead({ rect: [u0, u1, y0, y1], rise }), shape: [[0, d], [0, d + frameDepth], [style.frame, d + frameDepth], [style.frame, d]], isClosed: true, toPoint })
  const inner = [u0 + style.frame, u1 - style.frame, y0 + style.frame, rise ? spring : y1 - style.frame]
  const total = style.fields.reduce((sum, { share }) => sum + share, 0)
  let low = inner[2]
  style.fields.forEach((field, i) => {
    const high = low + ((inner[3] - inner[2]) * field.share) / total
    const isLast = i === style.fields.length - 1
    if (!isLast || rise) addRib({ pane, paint, rect: [inner[0], inner[1], high - style.transom / 2, high + style.transom / 2], depth: frameDepth })
    addField({ pane, field, rect: [inner[0], inner[1], low + (i > 0 ? style.transom / 2 : 0), high - (isLast && !rise ? 0 : style.transom / 2)] })
    low = high
  })
  if (rise && style.fan) addFan({ pane, fan: style.fan, middle: (u0 + u1) / 2, foot: spring, half: (u1 - u0) / 2 - style.frame, rise: rise - style.frame })
}

function addGlass({ pane: { job, style, d }, rect: [u0, u1, y0, y1], rise }: { pane: Pane; rect: number[]; rise: number }) {
  const { face, layers } = job
  const seed = scatter(Math.round((u0 + face.origin.x) * 10) + Math.round(y0 * 10) * 17, 3)
  const data = new Color(u1 - u0, y1 - y0, packRoom({ room: style.room, seed, display: style.display }))
  const outline = traceHead({ rect: [0, u1 - u0, 0, y1 - y0], rise })
  extrude({ builder: layers.glass, colour: data, outline, from: d, to: d, parts: 'front', toPoint: (u, y, h) => face.point(u0 + u, y0 + y, h) })
}

/** Outline of a hole, counter-clockwise from its lower left corner, with a round or flat arch of the height rise */
function traceHead({ rect: [u0, u1, y0, y1], rise }: { rect: number[]; rise: number }) {
  if (!rise) return [[u0, y0], [u1, y0], [u1, y1], [u0, y1]]
  const half = (u1 - u0) / 2
  // a head higher than half its width is a full circle
  if (rise > half * 1.5) return Array.from({ length: arcSteps * 2 }, (_, i) => [u0 + half + Math.cos((i / arcSteps) * Math.PI) * half, y1 - half + Math.sin((i / arcSteps) * Math.PI) * half])
  const radius = (half * half + rise * rise) / (2 * rise)
  const reach = Math.asin(Math.min(half / radius, 1))
  const arch = Array.from({ length: arcSteps + 1 }, (_, i) => {
    const angle = reach - (i / arcSteps) * reach * 2
    return [u0 + half + Math.sin(angle) * radius, y1 - radius + Math.cos(angle) * radius]
  })
  return y1 - rise - y0 < 0.01 ? arch : [[u0, y0], [u1, y0], ...arch]
}

function addField({ pane, field, rect: [u0, u1, y0, y1] }: { pane: Pane; field: WindowField; rect: number[] }) {
  const { style, job } = pane
  const paint = pickPaint(job, field.finish ?? style.finish)
  const width = (u1 - u0) / field.leaves
  for (let i = 0; i < field.leaves; i++) {
    const [left, right] = [u0 + i * width, u0 + (i + 1) * width]
    const inner = [left + style.leaf, right - style.leaf, y0 + style.leaf, y1 - style.leaf]
    for (const rect of [[left, inner[0], y0, y1], [inner[1], right, y0, y1], [inner[0], inner[1], y0, inner[2]], [inner[0], inner[1], inner[3], y1]]) addRib({ pane, paint, rect, depth: leafDepth })
    if (field.kind === 'panel') addPanels({ pane, paint, field, rect: inner })
    else addBars({ pane, paint, field, rect: inner })
    if (field.kind === 'lattice') addLattice({ pane, paint, rect: inner })
  }
}

function addBars({ pane, paint, field: { cols, rows }, rect: [u0, u1, y0, y1] }: { pane: Pane; paint: Paint; field: WindowField; rect: number[] }) {
  const half = pane.style.bar / 2
  for (let i = 1; i < cols; i++) {
    const u = u0 + ((u1 - u0) * i) / cols
    addRib({ pane, paint, rect: [u - half, u + half, y0, y1], depth: barDepth })
  }
  for (let i = 1; i < rows; i++) {
    const y = y0 + ((y1 - y0) * i) / rows
    addRib({ pane, paint, rect: [u0, u1, y - half, y + half], depth: barDepth })
  }
}

/** Solid leaf with sunk panels between its rails */
function addPanels({ pane: { job: { face }, d, style }, paint, field: { cols, rows }, rect: [u0, u1, y0, y1] }: { pane: Pane; paint: Paint; field: WindowField; rect: number[] }) {
  face.panel({ ...paint, rect: [u0, u1, y0, y1], d: d + 0.02, uv: [u0, y0, u1, y1] })
  const [width, height] = [(u1 - u0) / cols, (y1 - y0) / rows]
  for (let i = 0; i < cols; i++) for (let k = 0; k < rows; k++) {
    const gap = style.leaf * 0.45
    const [a, b, low, high] = [u0 + i * width + gap, u0 + (i + 1) * width - gap, y0 + k * height + gap, y0 + (k + 1) * height - gap]
    sweep({ ...paint, path: [[a, low], [b, low], [b, high], [a, high]], shape: [[0, d + 0.02], [0.012, d + 0.045], [0.045, d + 0.045], [0.06, d + 0.03]], isClosed: true, toPoint: (u, y, h) => face.point(u, y, h) })
  }
}

/** Long octagon with an oval inside and ties to the frame */
function addLattice({ pane: { job: { face }, d }, paint: { builder, colour }, rect: [u0, u1, y0, y1] }: { pane: Pane; paint: Paint; rect: number[] }) {
  const [middle, centre, half, tall] = [(u0 + u1) / 2, (y0 + y1) / 2, (u1 - u0) / 2, (y1 - y0) / 2]
  const at = ([across, up]: number[]) => face.point(middle + across * half, centre + up * tall, d + 0.02)
  const octagon = [[-0.72, -0.5], [-0.3, -0.82], [0.3, -0.82], [0.72, -0.5], [0.72, 0.5], [0.3, 0.82], [-0.3, 0.82], [-0.72, 0.5], [-0.72, -0.5]]
  const oval = Array.from({ length: 13 }, (_, i) => [Math.sin((i / 6) * Math.PI) * 0.4, Math.cos((i / 6) * Math.PI) * 0.42])
  const ties = [[[-1, 0], [-0.72, 0]], [[1, 0], [0.72, 0]], [[0, 1], [0, 0.42]], [[0, -1], [0, -0.42]], [[-1, 1], [-0.3, 0.82]], [[1, 1], [0.3, 0.82]], [[-1, -1], [-0.3, -0.82]], [[1, -1], [0.3, -0.82]], [[-0.4, 0], [0.4, 0]]]
  for (const line of [octagon, oval, ...ties]) builder.tube({ path: line.map(at), radii: line.map(() => 0.011), sides: 4, colour })
}

function addFan({ pane, fan, middle, foot, half, rise }: { pane: Pane; fan: NonNullable<WindowStyle['fan']>; middle: number; foot: number; half: number; rise: number }) {
  const { job, style, d } = pane
  const { builder, colour } = pickPaint(job, fan.finish ?? style.finish)
  const at = (angle: number, share: number) => [middle - Math.cos(angle) * half * share, foot + Math.sin(angle) * rise * share]
  const first = fan.rings[0] ?? 0
  const bar = [[0, d], [0, d + barDepth], [style.bar, d + barDepth], [style.bar, d]]
  const toPoint = (u: number, y: number, h: number) => job.face.point(u, y, h)
  for (let i = 1; i < fan.rays; i++) {
    const angle = (i / fan.rays) * Math.PI
    sweep({ builder, colour, path: [at(angle, first), at(angle, 1)], shape: bar.map(([side, h]) => [side - style.bar / 2, h]), toPoint })
  }
  for (const ring of fan.rings) sweep({ builder, colour, path: Array.from({ length: arcSteps + 1 }, (_, i) => at((i / arcSteps) * Math.PI, ring)), shape: bar, toPoint })
}

/** Bar on the glass; its sides vanish first from afar */
function addRib({ pane: { job: { face }, d }, paint, rect: [u0, u1, y0, y1], depth }: { pane: Pane; paint: Paint; rect: number[]; depth: number }) {
  face.box({ ...paint, min: [u0, y0, d], max: [u1, y1, d + depth] })
}
