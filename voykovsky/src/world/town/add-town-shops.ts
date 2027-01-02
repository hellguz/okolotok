import { Color } from 'three/webgpu'
import type { WallSign } from '../../signs/sign-data'
import { addWindowUnit } from '../add-window-unit'
import { findTrade } from '../find-trade'
import { pickWindowSeed } from '../pick-window-seed'
import { scatter } from '../scatter'
import { addArmSign } from './add-arm-sign'
import { addClothAwning } from './add-cloth-awning'
import { addMoulding } from './add-moulding'
import type { TownHole, TownJob } from './town-job'
import { traceHole } from './trace-hole'

/** Large pane under three small ones, and a door between two narrow panes */
const cells = [[0, 1, 0, 0.78], [0, 1 / 3, 0.78, 1], [1 / 3, 2 / 3, 0.78, 1], [2 / 3, 1, 0.78, 1]]
const doorWidth = 1.02
const kick = 0.42
const [ink, cream] = ['#3a3128', '#efe6cf'].map((c) => new Color(c))
const brass = new Color('#a08a55')
/** Width of the cells of the sign texture for one metre of height, see create-sign-material.ts */
const signShape = 7

/** Shop fronts of one wall: windows, entrances, names, arm signs and awnings */
export function addTownShops({ job, holes, depth }: { job: TownJob; holes: TownHole[]; depth: number }) {
  if (!holes.length) return
  const { town, colours: { door }, building: { id }, layers, face } = job
  const isModern = town.style === 'modern'
  const hasAwning = !isModern && !job.signWall?.hasAwnings && scatter(id % 9973, 61) < 0.4
  for (const hole of holes) {
    const middle = middleOf(hole)
    if (hole.kind === 'shop') addWindowUnit({ layers, face, rect: hole.rect, d: -depth, type: 'shopfront', age: isModern ? 'steel' : 'wood', room: 'shop', seed: pickWindowSeed({ wall: job.signWall, u: middle, seed: hole.seed }), colour: door, ...(isModern ? {} : { cells }), isRecessed: true, display: findTrade({ wall: job.signWall, u: middle })?.display })
    else addEntry({ job, hole, depth })
    if (!isModern) addMoulding({ builder: layers[job.skins.timber], face, path: traceHole(hole), width: 0.12, depth: 0.045, colour: door })
    const [u0, u1, y0, y1] = hole.rect
    job.signWall?.fronts.push({ u0, u1, low: y0, high: y1, isDoor: hole.kind === 'entry', glass: -depth })
    if (hole.kind === 'shop') face.box({ builder: layers.plaster, min: [u0 - 0.12, y0 - 0.07, 0], max: [u1 + 0.12, y0, 0.12], colour: job.colours.trim })
    if (hasAwning && hole.kind === 'shop') addClothAwning({ job, u0, u1, y: y1 + 0.02 })
  }
  addNames({ job, holes })
}

/** Glazed door with a kick board, panes beside it and lights above */
function addEntry({ job, hole: { rect: [u0, u1, y0, y1], seed }, depth }: { job: TownJob; hole: TownHole; depth: number }) {
  const { layers, face, colours: { door }, town, skins } = job
  const width = Math.min(doorWidth, u1 - u0)
  const [a, b] = [(u0 + u1 - width) / 2, (u0 + u1 + width) / 2]
  const head = Math.min(y0 + 2.15, y1 - 0.25)
  const unit = { layers, face, d: -depth, age: town.style === 'modern' ? 'steel' : 'wood', room: 'shop', seed: pickWindowSeed({ wall: job.signWall, u: (u0 + u1) / 2, seed, isDoor: true }), colour: door, isRecessed: false } satisfies Partial<Parameters<typeof addWindowUnit>[0]>
  const builder = layers[skins.timber]
  addWindowUnit({ ...unit, rect: [a, b, y0 + kick, head], cells: [[0, 1, 0, 1]] })
  addWindowUnit({ ...unit, rect: [u0, u1, head, y1], cells: [[0, 1 / 3, 0, 1], [1 / 3, 2 / 3, 0, 1], [2 / 3, 1, 0, 1]] })
  for (const [p, q] of [[u0, a], [b, u1]]) if (q - p > 0.12) addWindowUnit({ ...unit, rect: [p, q, y0 + kick, head], type: 'plain' })
  face.panel({ builder, rect: [u0, u1, y0 - 0.1, y0 + kick], d: -depth + 0.03, uv: [0, 0, u1 - u0, kick], colour: door })
  face.box({ builder, min: [a + 0.12, y0 + 0.1, -depth + 0.03], max: [b - 0.12, y0 + kick - 0.06, -depth + 0.05], colour: door })
  layers.metal.tube({ path: [face.point(b - 0.09, y0 + 0.85, -depth + 0.12), face.point(b - 0.09, y0 + 1.3, -depth + 0.12)], radii: [0.014, 0.014], sides: 5, colour: brass })
}

/** Painted board over the whole front, or letters on the wall in the oldest houses */
function addNames({ job, holes }: { job: TownJob; holes: TownHole[] }) {
  const { town, colours: { door, trim, base, wall }, floors, layers, skins, face, signs, shops, signWall, building: { id } } = job
  const foot = Math.max(...holes.map(({ rect }) => rect[3])) + 0.13
  const ceiling = floors[Math.max(...holes.map(({ level }) => level)) + 1]
  const room = ceiling - 0.06 - foot
  const height = Math.min(room, 0.5)
  if (height < 0.2) return
  const [from, to] = [Math.min(...holes.map(({ rect }) => rect[0])) - 0.12, Math.max(...holes.map(({ rect }) => rect[1])) + 0.12]
  const hasBoard = town.style !== 'oldTown' && !job.ownSigns.some(isDarkLettering)
  const d = hasBoard ? 0.07 : 0.012
  if (hasBoard) {
    face.box({ builder: layers[skins.timber], min: [from, foot, 0], max: [to, foot + height, 0.06], colour: door })
    face.box({ builder: layers.plaster, min: [from - 0.05, foot + height, 0], max: [to + 0.05, foot + height + 0.05, 0.13], colour: trim })
  }
  if (signWall) Object.assign(signWall, { bandLow: foot, bandHigh: foot + height, bandDepth: hasBoard ? 0.06 : 0, bandColour: hasBoard ? door : town.hasBase ? base : wall })
  // known shop signs bring their own letters
  if (job.ownSigns.length) return
  shops.forEach(({ u, name }, i) => {
    const place = signs.get(name)
    if (!place) return
    const entry = holes.toSorted((a, b) => Math.abs(middleOf(a) - u) - Math.abs(middleOf(b) - u))[0]
    const wide = Math.min((height - 0.06) * signShape, (to - from) / shops.length)
    const middle = Math.min(Math.max(middleOf(entry), from + wide / 2), to - wide / 2)
    const [y, half] = [foot + height / 2, wide / signShape / 2]
    face.panel({ builder: layers.sign, rect: [middle - wide / 2, middle + wide / 2, y - half, y + half], d, uv: place, colour: hasBoard ? cream : ink })
    if (scatter(id % 9973, 70 + i) < 0.6 && town.style !== 'modern') addArmSign({ job, u: entry.rect[scatter(id % 9973, 80) < 0.5 ? 0 : 1], y: Math.min(foot + 0.1, ceiling - 0.5), place, colour: door })
  })
}

/** Dark letters seen on a photo are fixed to the bare wall, so there is no board behind them */
function isDarkLettering({ make, isPhoto, back, lines = [] }: WallSign) {
  return isPhoto && make === 'letters' && !back && lines.flat().every(([, ink]) => new Color(ink).getHSL({ h: 0, s: 0, l: 0 }).l < 0.3)
}

function middleOf({ rect }: TownHole) {
  return (rect[0] + rect[1]) / 2
}
