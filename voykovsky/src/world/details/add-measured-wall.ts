import { Color } from 'three/webgpu'
import { Face } from '../../geometry/face'
import { addFacade } from '../add-facade'
import { addReveal } from '../add-reveal'
import { addRoofline } from '../add-roofline'
import { addSkin } from '../add-skin'
import { addWindow } from '../add-window'
import { addWindowUnit } from '../add-window-unit'
import type { Point2 } from '../area'
import type { FacadeJob } from '../facade-job'
import { pickFinish } from '../pick-finish'
import { scatter } from '../scatter'
import type { SignWall } from '../sign-wall'
import { addWallDetail } from './add-wall-detail'
import type { MeasuredWall, SetBackDetail, WallDetail, WallHole, WallRow } from './wall-detail'

/** Shortest piece of wall that still gets the pattern of its side */
const shortest = 1
/** Place of the glass above a door */
const lightDepth = -0.12

/** A wall whose windows and attached objects are measured in photos, in one or more pieces; what they do not show follows the pattern of the side */
export function addMeasuredWall({ job, pieces }: { job: FacadeJob; pieces: MeasuredWall[] }) {
  const sorted = pieces.toSorted((a, b) => a.span[0] - b.span[0])
  const starts = [0, ...sorted.map(({ span }) => span[1])]
  const ends = [...sorted.map(({ span }) => span[0]), job.face.length]
  starts.forEach((from, i) => {
    if (from > ends[i] + 0.01) throw new Error(`Measured pieces of a wall overlap at ${from} m`)
    if (ends[i] - from > shortest) addRest({ job, from, to: ends[i] })
  })
  if (job.signWall) job.signWall.measuredSpans = sorted.map(({ span }) => span)
  for (const wall of sorted) addPiece({ job, wall })
  if (job.top > job.party + 1) addRoofline({ job, finish: pickFinish(job), y: job.top + 0.35 })
}

function addPiece({ job, wall }: { job: FacadeJob; wall: MeasuredWall }) {
  const { top } = job
  const [from, to] = wall.span
  const own: FacadeJob = { ...job, side: { ...job.side, darkFrames: 0 } }
  const setBacks = wall.items.filter(isSetBack)
  for (const row of wall.rows) addRow({ job: own, wall, row, setBacks })
  for (const { at, y, d, colour } of setBacks) addReveal({ job, rect: [...at, ...y], depth: -d, colour: new Color(colour ?? wall.wall) })
  const eaves = Math.max(...wall.rows.map(({ y }) => y[1]))
  addSkin({ job, skin: wall.skin ?? 'ceramic', rect: [from, to, eaves, top], colour: new Color(wall.crown ?? wall.wall), width: to - from })
  for (const item of wall.items) addWallDetail({ job, item })
}

function addRest({ job, from, to }: { job: FacadeJob; from: number; to: number }) {
  const { face, signWall } = job
  const inside = (u: number) => u > from && u < to
  const own = signWall && { ...signWall, fronts: [], pipes: [], panels: [], trades: signWall.trades.map((trade) => ({ ...trade, u: trade.u - from })) }
  addFacade({
    ...job,
    signWall: own,
    // the roofline belongs to the whole wall
    side: job.side && { ...job.side, roofline: undefined, attic: undefined },
    face: new Face({ from: face.point(from, 0, 0), to: face.point(to, 0, 0) }),
    doors: job.doors.filter(inside).map((u) => u - from),
    shops: job.shops.filter(({ u }) => inside(u)).map((shop) => ({ ...shop, u: shop.u - from })),
    openings: job.openings.filter(({ u0 }) => inside(u0)).map((opening) => ({ ...opening, u0: opening.u0 - from, u1: opening.u1 - from })),
  })
  if (signWall && own) addFound({ signWall, own, from })
}

/** Windows, pipes and sign strip that the pattern found in a piece; they count from the start of the piece, for the wall from its own start */
function addFound({ signWall, own, from }: { signWall: SignWall; own: SignWall; from: number }) {
  signWall.fronts.push(...own.fronts.map((front) => ({ ...front, u0: front.u0 + from, u1: front.u1 + from })))
  signWall.panels.push(...own.panels.map((panel) => ({ ...panel, u0: panel.u0 + from, u1: panel.u1 + from })))
  signWall.pipes.push(...own.pipes.map((u) => u + from))
  Object.assign(signWall, { bandLow: own.bandLow, bandHigh: own.bandHigh, bandDepth: own.bandDepth, bandColour: own.bandColour })
}

function isSetBack(item: WallDetail): item is SetBackDetail {
  return item.kind === 'loggia' || item.kind === 'projection'
}

/** Where the wall steps back or forward, its piece of the row moves with it */
function addRow({ job, wall, row, setBacks }: { job: FacadeJob; wall: MeasuredWall; row: WallRow; setBacks: SetBackDetail[] }) {
  const [y0, y1] = row.y
  const [start, end] = wall.span
  const steps = setBacks.filter(({ y }) => y[0] < y1 && y[1] > y0).sort((a, b) => a.at[0] - b.at[0])
  let from = start
  for (const { at, y, d, colour } of steps) {
    const { face } = job
    const [low, high] = [Math.max(y[0], y0), Math.min(y[1], y1)]
    addHoles({ job, wall, row: cutRow(row, [from, at[0]]), span: [from, at[0]] })
    for (const rest of [[y0, low], [high, y1]] satisfies Point2[]) addHoles({ job, wall, row: { ...row, y: rest, holes: [] }, span: at })
    const moved = new Face({ from: face.point(0, 0, d), to: face.point(face.length, 0, d) })
    addHoles({ job: { ...job, face: moved }, wall, row: { ...cutRow(row, at), y: [low, high], colour: colour ?? row.colour }, span: at })
    from = at[1]
  }
  addHoles({ job, wall, row: cutRow(row, [from, end]), span: [from, end] })
}

function cutRow(row: WallRow, [from, to]: Point2): WallRow {
  return { ...row, holes: row.holes.filter(({ at: [a, b] }) => a + b > from * 2 && a + b < to * 2) }
}

/** The wall is split halfway between two holes, and halfway up between holes that stand above each other */
function addHoles({ job, wall, span: [from, to], row: { y: [y0, y1], isBase, skin = isBase ? 'paintedCeramic' : wall.skin ?? 'ceramic', colour: paint, holes } }: { job: FacadeJob; wall: MeasuredWall; span: Point2; row: WallRow }) {
  const colour = new Color(paint ?? (isBase ? wall.base : wall.wall))
  const accent = new Color(isBase ? wall.baseReveal : wall.reveal)
  const sill = wall.sill ? new Color(wall.sill) : undefined
  if (!holes.length) return addSkin({ job, skin, rect: [from, to, y0, y1], colour, width: to - from })
  const patches = splitRow({ holes, span: [from, to], y: [y0, y1] })
  patches.forEach(({ rect, hole: { at: [a, b], y: [low, high], isDoor, hasSill = !isDoor, trim, arch, rise, reveal, type, age, room, cells, lights = [] } }) => {
    const [u0, u1] = rect
    addWindow({ job: { ...job, accent: reveal ? new Color(reveal) : accent }, rect, holes: [[a, b, low, high]], colour, skin, width: u1 - u0, options: { sill, hasSill, isEmpty: isDoor, type, age, room, cells, shape: arch ? 'arch' : undefined, arch: arch ? new Color(arch) : undefined, rise } })
    for (const { at, y, d = lightDepth } of lights) addWindowUnit({ layers: job.layers, face: job.face, rect: [...at, ...y], d, type: 'shopfront', age, room: 'shop', seed: scatter(at[0], y[0]) })
    if (trim) addTrim({ job, rect: [a, b, low, high], trim, colour: reveal ? new Color(reveal) : accent })
  })
}

/** A piece of wall for every hole; holes that overlap along the wall share a column */
function splitRow({ holes, span: [from, to], y: [y0, y1] }: { holes: WallHole[]; span: Point2; y: Point2 }) {
  const columns: { at: Point2; holes: WallHole[] }[] = []
  for (const hole of holes.toSorted((a, b) => a.at[0] - b.at[0])) {
    const last = columns.at(-1)
    if (!last || hole.at[0] >= last.at[1]) {
      columns.push({ at: [...hole.at], holes: [hole] })
      continue
    }
    last.at[1] = Math.max(last.at[1], hole.at[1])
    last.holes.push(hole)
  }
  return columns.flatMap(({ at, holes: stacked }, i) => {
    const u0 = i === 0 ? from : (columns[i - 1].at[1] + at[0]) / 2
    const u1 = i === columns.length - 1 ? to : (at[1] + columns[i + 1].at[0]) / 2
    const upward = stacked.toSorted((a, b) => a.y[0] - b.y[0])
    return upward.map((hole, j) => {
      const low = j === 0 ? y0 : (upward[j - 1].y[1] + hole.y[0]) / 2
      const high = j === upward.length - 1 ? y1 : (hole.y[1] + upward[j + 1].y[0]) / 2
      if (low > hole.y[0] || high < hole.y[1]) throw new Error(`Two openings overlap at ${hole.at[0]} m along a wall`)
      return { rect: [u0, u1, low, high], hole }
    })
  })
}

/** Flat frame on both sides of an opening and a wider one above it */
function addTrim({ job: { face, layers: { plaster: builder } }, rect: [a, b, low, high], trim, colour }: { job: FacadeJob; rect: number[]; trim: number; colour: Color }) {
  for (const [u0, u1, y0, y1] of [[a - trim, a, low, high], [b, b + trim, low, high], [a - trim, b + trim, high, high + trim * 1.3]]) face.box({ builder, min: [u0, y0, 0], max: [u1, y1, 0.06], colour })
}
