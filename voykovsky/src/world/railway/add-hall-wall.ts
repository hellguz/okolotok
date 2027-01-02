import type { Color } from 'three/webgpu'
import type { Point2 } from '../area'
import { Spot, type Point3 } from '../street/spot'
import type { StreetParts } from '../street/street-parts'
import { addDial } from './add-dial'
import type { HallPaints } from './add-hall'
import { addHallBand } from './add-hall-band'
import { addHallOpening } from './add-hall-opening'
import { findHallArch } from './find-hall-arch'
import { findHallProfile } from './find-hall-profile'
import type { HallBlock, HallOpening, HallSide } from './railway'
import { courseHigh, spreadBrackets } from './spread-brackets'

/** Heights above the foot of a block: the yellow strip at the ground and the usual white plinth */
const [footTop, plinthTop] = [0.17, 0.5]
const quoin = { wide: 0.55, high: 0.5, pitch: 1, deep: 0.06 }
/** Half the width of a panel with vents, which leaves no room for the frieze */
const ventsHalf = 1.9

interface Job { parts: StreetParts; spot: Spot; angle: number; block: HallBlock; side?: HallSide; length: number; gable: number; paints: HallPaints }

/** One wall of a block. Without a side it stays plain, as the parts inside other blocks are */
export function addHallWall(job: Job) {
  const { spot, block: { base = 0, course, eaves, hasBand }, side, length, paints } = job
  addField({ ...job, openings: side?.openings ?? [], top: eaves })
  if (job.gable) addGable(job)
  if (!side) return
  for (const opening of side.openings) addHallOpening({ parts: job.parts, spot, opening, course, paints })
  addBands(job, side.openings)
  addFrieze(job)
  if (hasBand) addHallBand({ spot, base, course, length, colour: paints.trim })
  else addQuoins(job, side)
  for (const u of side.pipes ?? []) addPipe({ ...job, u })
  if (side.clock) addClock({ ...job, clock: side.clock })
  if (side.vents) addVents({ ...job, vents: side.vents })
}

/** Corner stones at the ends of a wall and in columns between */
function addQuoins({ spot, block: { base = 0, course }, length, paints }: Job, { corners = [true, true], piers = [], plinth = plinthTop }: HallSide) {
  const columns = [...(corners[0] ? [quoin.wide / 2] : []), ...(corners[1] ? [length - quoin.wide / 2] : []), ...piers]
  for (let y = base + plinth + 0.35; y + quoin.high < course; y += quoin.pitch) for (const u of columns) addPlate({ spot, u: [u - quoin.wide / 2, u + quoin.wide / 2], y: [y, y + quoin.high], deep: quoin.deep, colour: paints.trim })
}

/** Plaster with holes for the openings */
function addField({ spot, block: { base = 0 }, openings, length, top, paints }: Job & { openings: HallOpening[]; top: number }) {
  const foot = base - (base ? 0 : 0.3)
  const holes = [...openings].sort((a, b) => a.at - b.at)
  const edges = [0, ...holes.flatMap(({ at, width }) => [at - width / 2, at + width / 2]), length]
  for (let i = 0; i < edges.length; i += 2) addPiece({ spot, corners: [[edges[i], foot], [edges[i + 1], foot], [edges[i + 1], top], [edges[i], top]], colour: paints.wall })
  for (const hole of holes) {
    const arch = findHallArch({ opening: hole, grow: 0 })
    for (let k = 1; k < arch.length; k++) if (arch[k][0] > arch[k - 1][0] + 0.001) addPiece({ spot, corners: [arch[k - 1], arch[k], [arch[k][0], top], [arch[k - 1][0], top]], colour: paints.wall })
    if (hole.sill > 0) addPiece({ spot, corners: [[arch[0][0], foot], [arch[arch.length - 1][0], foot], [arch[arch.length - 1][0], hole.sill], [arch[0][0], hole.sill]], colour: paints.wall })
  }
}

function addPiece({ spot, corners: [a, b, c, d], colour }: { spot: Spot; corners: Point2[]; colour: Color }) {
  spot.quad({ material: 'paintedPlaster', corners: [[...a, 0], [...b, 0], [...c, 0], [...d, 0]], uv: [a[0], Math.min(a[1], b[1]), b[0], c[1]], colour })
}

/** White wall between the eaves and a sloping roof, with yellow fields */
function addGable({ spot, block, length, gable, paints }: Job) {
  const near = block.v[0]
  const line = findHallProfile(block).map(([v, y]): Point2 => [gable > 0 ? v - near : length - (v - near), y])
  const points = gable > 0 ? line : [...line].reverse()
  for (let i = 1; i < points.length; i++) {
    const [[u0, y0], [u1, y1]] = [points[i - 1], points[i]]
    const [a, b] = [Math.max(u0, 0), Math.min(u1, length)]
    const [ya, yb] = [a, b].map((u) => y0 + ((y1 - y0) * (u - u0)) / (u1 - u0))
    addPiece({ spot, corners: [[a, block.eaves], [b, block.eaves], [b, yb], [a, ya]], colour: paints.trim })
  }
}

/** Yellow strip at the ground, white plinth, the band that joins the arches and the string course */
function addBands({ spot, block: { base = 0, course }, side, length, paints }: Job, openings: HallOpening[]) {
  if (!base) for (const { y: [low, high], deep, colour } of [{ y: [-0.3, footTop], deep: 0.05, colour: paints.foot }, { y: [footTop, side?.plinth ?? plinthTop], deep: 0.07, colour: paints.plinth }]) {
    const holes = openings.filter(({ sill }) => sill < high).sort((a, b) => a.at - b.at)
    for (const [from, to] of gaps({ length, holes, grow: 0 })) addPlate({ spot, u: [from, to], y: [low, high], deep, colour })
    for (const { at, width, sill } of holes) if (sill - low > 0.05) addPlate({ spot, u: [at - width / 2, at + width / 2], y: [low, sill], deep, colour })
  }
  const holes = openings.filter(({ kind }) => kind !== 'niche').sort((a, b) => a.at - b.at)
  if (holes.length) {
    const { spring } = holes[0]
    for (const [from, to] of gaps({ length, holes, grow: 0.36 })) addPlate({ spot, u: [from, to], y: [spring - 0.32, spring + 0.06], deep: 0.045, colour: paints.trim })
  }
  addPlate({ spot, u: [-0.08, length + 0.08], y: [course, course + courseHigh], deep: 0.09, colour: paints.trim })
}

function gaps({ length, holes, grow }: { length: number; holes: HallOpening[]; grow: number }) {
  const edges = [-0.04, ...holes.flatMap(({ at, width }) => [at - width / 2 - grow, at + width / 2 + grow]), length + 0.04]
  return Array.from({ length: edges.length / 2 }, (_, i): Point2 => [edges[i * 2], edges[i * 2 + 1]]).filter(([from, to]) => to - from > 0.05)
}

/** White field under the eaves with yellow panels between the brackets, a pale raised one in the upper row, and small drops under the course */
function addFrieze({ spot, block, side, length, paints }: Job) {
  const { course, eaves, rows = 1 } = block
  const low = course + courseHigh
  const spots = spreadBrackets({ length, pitch: block.pitch, side })
  if (!block.hasBand) for (let i = 1; i < spots.length; i++) addDrop({ spot, at: (spots[i - 1] + spots[i]) / 2, course, colour: paints.trim })
  if (eaves - low < 0.5) return
  addPlate({ spot, u: [0, length], y: [low, eaves], deep: 0.03, colour: paints.trim })
  const vents = side?.vents
  const high = Math.min((eaves - low - 0.1) / rows, 0.8)
  for (let i = 1; i < spots.length; i++) {
    const [a, b] = [spots[i - 1] + 0.1, spots[i] - 0.1]
    const middle = (a + b) / 2
    if (vents && Math.abs(middle - vents[0]) < ventsHalf + (b - a) / 2) continue
    for (let row = 0; row < rows; row++) {
      const y: Point2 = [low + 0.09 + row * high, low + (row + 1) * high]
      addPlate({ spot, u: [a, b], y, deep: 0.036, colour: paints.wall })
      const frame = Math.min((b - a) * 0.17, 0.13)
      if (row === rows - 1) addPlate({ spot, u: [a + frame, b - frame], y: [y[0] + frame * 0.8, y[1] - frame * 0.8], deep: 0.065, colour: paints.panel })
    }
  }
}

/** Small stepped stone under the string course */
function addDrop({ spot, at, course, colour }: { spot: Spot; at: number; course: number; colour: Color }) {
  addPlate({ spot, u: [at - 0.14, at + 0.14], y: [course - 0.07, course], deep: 0.09, colour })
  addPlate({ spot, u: [at - 0.1, at + 0.1], y: [course - 0.17, course - 0.07], deep: 0.065, colour })
}

/** Downpipe with a swan neck from the gutter back to the wall */
function addPipe({ spot, block: { base = 0, eaves, roof }, paints, u }: Job & { u: number }) {
  const reach = (roof?.overhang ?? 0.5) + 0.07
  const edge = eaves - (roof ? roof.overhang * roof.slope : 0)
  const path: Point3[] = [[u, edge + 0.05, reach], [u, edge - 0.18, reach], [u, edge - 0.75, 0.16], [u, edge - 0.95, 0.12], [u, base + 0.25, 0.12], [u, base + 0.12, 0.26]]
  spot.tube({ material: 'metal', path, radii: path.map(() => 0.055), sides: 8, colour: paints.pipe })
  for (let y = base + 0.9; y < edge - 1.1; y += 1.5) spot.box({ material: 'metal', min: [u - 0.075, y, 0], max: [u + 0.075, y + 0.04, 0.18], colour: paints.pipe })
}

function addClock({ parts, spot, angle, clock: [u, y], paints }: Job & { clock: Point2 }) {
  spot.tube({ material: 'metal', path: [[u, y, 0], [u, y, 0.1], [u, y, 0.22], [u, y, 0.225]], radii: [0.42, 0.42, 0.42, 0.4], sides: 28, colour: paints.edge })
  // a dial is drawn along the front, so its own place is turned to look out of the wall
  addDial({ spot: new Spot({ parts, origin: spot.point([u, 0, 0]), angle: angle - Math.PI / 2 }), u: 0.23, y, radius: 0.38, side: 1 })
}

/** Yellow field with chamfered corners and two louvres */
function addVents({ spot, vents: [u, y], paints }: Job & { vents: Point2 }) {
  spot.slab({ material: 'paintedPlaster', outline: [[u - 1.8, y - 1], [u + 1.8, y - 1], [u + 1.8, y + 0.25], [u + 0.85, y + 0.95], [u - 0.85, y + 0.95], [u - 1.8, y + 0.25]], from: 0, to: 0.05, colour: paints.wall })
  for (const aside of [-0.42, 0.42]) {
    addPlate({ spot, u: [u + aside - 0.27, u + aside + 0.27], y: [y - 0.38, y + 0.62], deep: 0.07, colour: paints.wall })
    for (let k = 0; k < 9; k++) spot.box({ material: 'metal', min: [u + aside - 0.2, y - 0.3 + k * 0.094, 0.07], max: [u + aside + 0.2, y - 0.25 + k * 0.094, 0.09], colour: paints.plinth })
  }
}

function addPlate({ spot, u: [left, right], y: [low, high], deep, colour }: { spot: Spot; u: Point2; y: Point2; deep: number; colour: Color }) {
  spot.box({ material: 'paintedPlaster', min: [left, low, 0], max: [right, high, deep], colour })
}
