import { Color } from 'three/webgpu'
import { addWindowUnit } from '../add-window-unit'
import { scatter } from '../scatter'
import { addMoulding } from './add-moulding'
import { addShutters } from './add-shutters'
import type { TownHole, TownJob } from './town-job'
import { traceHole } from './trace-hole'

/** Shares of the opening for each sash: two high ones, two with a transom light each, two under one wide light */
const sashes = { pair: [[0, 0.5, 0, 1], [0.5, 1, 0, 1]], cross: [[0, 0.5, 0, 0.66], [0.5, 1, 0, 0.66], [0, 0.5, 0.66, 1], [0.5, 1, 0.66, 1]], transom: [[0, 0.5, 0, 0.7], [0.5, 1, 0, 0.7], [0, 1, 0.7, 1]] }
/** Glazing bar: width, and how far it stands in front of the glass */
const bar = { width: 0.026, depth: 0.022 }
/** Openings higher than this have transom lights */
const highFrom = 1.68
const zinc = new Color('#8d9294')

/** Window with its surround, sill, head and shutters */
export function addTownWindow({ job, hole, depth }: { job: TownJob; hole: TownHole; depth: number }) {
  const { town, colours: { frame, trim }, face, layers } = job
  const { rect, seed, level } = hole
  const [u0, u1, y0, y1] = rect
  const [width, height] = [u1 - u0, y1 - y0]
  const isSmall = town.style === 'outbuilding'
  const kind = town.panes === 'transom' ? 'transom' : town.panes === 'cross' && height > highFrom ? 'cross' : 'pair'
  const isWide = town.panes === 'wide'
  addWindowUnit({ layers, face, rect, d: -depth, age: isWide ? 'steel' : 'wood', room: isWide ? 'office' : isSmall ? 'empty' : 'home', seed, colour: frame, isRecessed: true, ...(isWide ? { panes: [Math.max(Math.round(width / 1.2), 1), 1] satisfies [number, number] } : { cells: sashes[kind] }) })
  if (town.panes === 'cross') addBars({ job, rect, heights: kind === 'cross' ? [0.33] : [0.34, 0.67], d: -depth + bar.depth })
  if (isWide) return face.box({ builder: layers.metal, min: [u0, y0 - 0.02, -depth], max: [u1, y0, 0.03], colour: frame })
  // sill with its zinc cover
  const reach = town.surround === 'moulded' ? 0.2 : 0.07
  face.box({ builder: layers.plaster, min: [u0 - reach, y0 - 0.09, 0], max: [u1 + reach, y0 - 0.012, 0.1], colour: trim })
  layers.metal.isFine = true
  face.box({ builder: layers.metal, min: [u0 - reach - 0.01, y0 - 0.012, -depth + 0.05], max: [u1 + reach + 0.01, y0 + 0.004, 0.12], colour: zinc })
  layers.metal.isFine = false
  if (isSmall) return
  const isPicked = isHeaded({ job, u: (u0 + u1) / 2 })
  if (!isBare({ job, level, isPicked })) addSurround({ job, hole })
  addHead({ job, hole, kind: isPicked ? town.heads[level - job.lower] ?? 'none' : 'none' })
  if (town.shutters && !(level <= job.lower && town.style === 'gruenderzeit')) addShutters({ job, rect, isClosed: scatter(seed, 9) < 0.03 })
}

function isBare({ job: { plan, lower }, level: own, isPicked }: { job: TownJob; level: number; isPicked: boolean }) {
  const { cladding } = plan
  const level = own - lower
  if (cladding?.isBare && level >= cladding.from && level < (cladding.to ?? Infinity)) return true
  return level > 0 && !isPicked && plan.isBare === true
}

function isHeaded({ job: { plan: { headed, axes }, face }, u }: { job: TownJob; u: number }) {
  if (!headed) return true
  const [first, count] = headed
  const axis = Math.floor((u / face.length) * axes)
  return axis >= first && axis < first + count
}

function addBars({ job: { face, layers: { frame: builder }, colours: { frame } }, rect: [u0, u1, y0, y1], heights, d }: { job: TownJob; rect: number[]; heights: number[]; d: number }) {
  builder.isFine = true
  for (const share of heights) {
    const y = y0 + (y1 - y0) * share
    face.box({ builder, min: [u0 + 0.06, y - bar.width / 2, d - 0.03], max: [u1 - 0.06, y + bar.width / 2, d], colour: frame })
  }
  builder.isFine = false
}

function addSurround({ job: { town, layers: { plaster: builder }, face, colours: { trim } }, hole }: { job: TownJob; hole: TownHole }) {
  if (town.surround === 'none') return
  const path = traceHole(hole)
  const isMoulded = town.surround === 'moulded'
  addMoulding({ builder, face, path, width: isMoulded ? 0.17 : 0.13, depth: isMoulded ? 0.04 : 0.022, colour: trim })
  if (isMoulded) addMoulding({ builder, face, path, width: 0.05, depth: 0.062, from: 0.04, colour: trim })
}

/** Straight cornice or triangular pediment over the window */
function addHead({ job: { layers: { plaster: builder }, face, colours: { trim, wall }, floors }, hole: { rect: [u0, u1, , y1], level }, kind }: { job: TownJob; hole: TownHole; kind: 'none' | 'ledge' | 'triangle' }) {
  const [a, b, foot] = [u0 - 0.24, u1 + 0.24, y1 + 0.22]
  const room = floors[level + 1] - foot - 0.12
  if (kind === 'none' || room < 0.05) return
  face.box({ builder, min: [a + 0.07, foot - 0.02, 0], max: [b - 0.07, foot + 0.05, 0.1], colour: trim })
  face.box({ builder, min: [a, foot + 0.05, 0], max: [b, foot + 0.11, 0.18], colour: trim })
  const rise = Math.min(((b - a) / 2) * 0.42, room - 0.14)
  if (kind !== 'triangle' || rise < 0.2) return
  const middle = (a + b) / 2
  const crown = foot + 0.11
  builder.triangle(face.point(a, crown, 0.05), face.point(b, crown, 0.05), face.point(middle, crown + rise, 0.05), wall.clone().lerp(trim, 0.6), [a, crown, b, crown, middle, crown + rise])
  addMoulding({ builder, face, path: [[a, crown], [middle, crown + rise], [b, crown]], width: 0.08, depth: 0.18, colour: trim })
  for (const u of [u0 - 0.13, u1 + 0.13]) face.box({ builder, min: [u - 0.05, foot - 0.24, 0], max: [u + 0.05, foot - 0.02, 0.11], colour: trim })
}
