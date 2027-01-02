import { Color } from 'three/webgpu'
import { local } from '../../place/local'
import { addArchHead } from '../add-arch-head'
import { addReveal } from '../add-reveal'
import type { Layer } from '../facade-job'
import { groundAt } from '../ground-at'
import { addHouseNumber } from './add-house-number'
import { addQuoins } from './add-quoins'
import { addTownDoor } from './add-town-door'
import { addTownGate } from './add-town-gate'
import { addTownShops } from './add-town-shops'
import { addTownWindow } from './add-town-window'
import { findLayer } from './find-layer'
import { planTownWall } from './plan-town-wall'
import type { TownHole, TownJob } from './town-job'

/** How far the wall reaches into the ground */
const sunk = 0.6
/** How far the plinth stands out */
const plinthDepth = 0.05

/** Wall of an old-town house with everything on it below the roof */
export function addTownWall(job: TownJob) {
  const { face, floors, lower, party, top, colours, skins, town, layers } = job
  if (face.length < 0.05) return
  if (party) {
    if (top - party > 0.05) addUpperWall(job)
    return
  }
  const holes = planTownWall(job)
  const low = Math.min(groundAt(job, 0), groundAt(job, face.length)) - sunk
  for (let level = 0; level < floors.length - 1; level++) {
    const isBase = level <= lower && town.hasBase && job.plan.kind !== 'plain'
    const rect = [0, face.length, level ? floors[level] : low, level === floors.length - 2 ? top : floors[level + 1]]
    const cover = coverOf({ job, level })
    addSheet({ job, skin: isBase ? 'grooved' : cover.skin, colour: isBase ? colours.base : cover.colour, rect, holes: lower ? cutHoles({ holes, low: rect[2], high: rect[3] }) : holes.filter((hole) => hole.level === level) })
  }
  for (const hole of holes) {
    const depth = depthOf(job, hole)
    const isBase = hole.level <= lower && town.hasBase
    const colour = isBase ? colours.base : coverOf({ job, level: hole.level }).colour
    addReveal({ job, rect: hole.rect, depth: depth + 0.03, colour, isSmall: hole.kind === 'window' })
    if (hole.rise) addArchHead({ job, rect: hole.rect, rise: hole.rise, back: -depth, skin: isBase ? 'grooved' : skins.wall, colour, reveal: colour, frame: colours.door })
    if (hole.kind === 'window') addTownWindow({ job, hole, depth })
    if (hole.kind === 'door') addTownDoor({ job, hole, depth })
    if (hole.kind === 'gate') addTownGate({ job, hole, depth })
  }
  addTownShops({ job, holes: holes.filter(({ kind }) => kind === 'shop' || kind === 'entry'), depth: 0.14 })
  if (local.houseNumbers === 'german') addHouseNumber({ job, holes })
  addPlinth({ job, holes, low, builder: layers[skins.plinth] })
  if (town.hasQuoins && job.plan.kind !== 'plain') addQuoins({ job, holes })
}

/** Wall over the roof of a neighbour, with windows where a photo shows them */
function addUpperWall(job: TownJob) {
  const { face, floors, party, top, colours, skins, plan, town } = job
  const from = plan.axes && plan.from ? plan.from : town.floors.length
  addSheet({ job, skin: skins.wall, colour: colours.wall, rect: [0, face.length, party - 0.3, from < town.floors.length ? floors[from] : top], holes: [] })
  const holes = from < town.floors.length ? planTownWall(job).filter(({ level }) => level >= from) : []
  for (let level = from; level < town.floors.length; level++) addSheet({ job, skin: skins.wall, colour: colours.wall, rect: [0, face.length, floors[level], level === town.floors.length - 1 ? top : floors[level + 1]], holes: holes.filter((hole) => hole.level === level) })
  for (const hole of holes) {
    const depth = depthOf(job, hole)
    addReveal({ job, rect: hole.rect, depth: depth + 0.03, colour: colours.wall, isSmall: true })
    addTownWindow({ job, hole, depth })
  }
}

/** Parts of all holes that lie between two heights: a door may reach down through a low storey */
function cutHoles({ holes, low, high }: { holes: TownHole[]; low: number; high: number }) {
  return holes.filter(({ rect }) => rect[2] < high && rect[3] > low).map((hole) => ({ ...hole, rect: [hole.rect[0], hole.rect[1], Math.max(hole.rect[2], low), Math.min(hole.rect[3], high)] })).toSorted((a, b) => a.rect[0] - b.rect[0])
}

/** Surface and colour of one level of a wall */
function coverOf({ job: { plan: { cladding }, layers, skins, colours, lower }, level: own }: { job: TownJob; level: number }) {
  const level = own - lower
  if (!cladding || (level < cladding.from && cladding.from > 0) || level >= (cladding.to ?? Infinity)) return { skin: skins.wall, colour: colours.wall }
  return { skin: findLayer({ layers, skin: cladding.skin }), colour: new Color(cladding.colour) }
}

function depthOf({ town }: TownJob, { kind }: TownHole) {
  if (kind === 'window') return town.style === 'oldTown' ? 0.09 : town.style === 'modern' ? 0.18 : 0.14
  return kind === 'door' ? 0.24 : kind === 'gate' ? 0.3 : 0.14
}

/** One level of wall around its holes */
function addSheet({ job, skin, colour, rect: [u0, u1, y0, y1], holes }: { job: TownJob; skin: Layer; colour: Color; rect: number[]; holes: TownHole[] }) {
  let start = u0
  for (const { rect: [a, b, low, high] } of holes) {
    addPiece({ job, skin, colour, rect: [start, a, y0, y1] })
    addPiece({ job, skin, colour, rect: [a, b, y0, low] })
    addPiece({ job, skin, colour, rect: [a, b, high, y1] })
    start = b
  }
  addPiece({ job, skin, colour, rect: [start, u1, y0, y1] })
}

function addPiece({ job: { layers, face, floors: [zero] }, skin, colour, rect }: { job: TownJob; skin: Layer; colour: Color; rect: number[] }) {
  const [u0, u1, y0, y1] = rect
  if (u1 - u0 < 0.005 || y1 - y0 < 0.005) return
  face.panel({ builder: layers[skin], rect, uv: [u0, y0 - zero, u1, y1 - zero], colour })
}

/** Proud foot of the wall, lower under shop windows and open at doors */
function addPlinth({ job, holes, low, builder }: { job: TownJob; holes: TownHole[]; low: number; builder: TownJob['layers'][Layer] }) {
  const { face, floors: [top], colours: { plinth }, town } = job
  if (town.plinth.height < 0.15) return
  const gaps = holes.filter(({ rect }) => rect[2] < top).toSorted((a, b) => a.rect[0] - b.rect[0]).map(({ rect }) => rect)
  const pieces = [...gaps.map(([a], i) => [i ? gaps[i - 1][1] : 0, a, top]), [gaps.at(-1)?.[1] ?? 0, face.length, top], ...gaps.map(([a, b, y0]) => [a, b, y0])]
  for (const [from, to, high] of pieces) if (to - from > 0.03 && high > low + 0.1) face.box({ builder, min: [from, low, 0], max: [to, high, plinthDepth], colour: plinth })
}
