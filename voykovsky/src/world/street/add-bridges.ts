import { Color, Vector3 } from 'three/webgpu'
import { floorHeight } from '../floor-height'
import { groundHeight } from '../ground-height'
import type { MeshBuilder } from '../../geometry/mesh-builder'
import type { Area, Deck } from '../area'
import { addTrackSlabs } from './add-track-slabs'
import type { StreetMaterial, StreetParts } from './street-parts'

/** A corner of a cross-section: the edge it is measured from (0 left, 1 right), metres inwards and metres above the deck */
type Corner = [0 | 1, number, number]

interface Strip { material: StreetMaterial; colour: Color; corners: Corner[]; hasEnds?: boolean }

const white = new Color('#f1eee6')
/** Concrete under the decks is black with soot and never washed by rain (photo 548904689620181) */
const underside = new Color('#35332f')
const sooty = new Color('#6b675f')
const asphalt = new Color('#393a3b')
const pavement = new Color('#6b6a66')
const slab = new Color('#8b867b')
const ballast = new Color('#8f8d88')
const smoothConcrete = new Color('#a7a398')
const kerb = new Color('#8f8b82')
const path = new Color('#5b5a58')
const brownSteel = new Color('#5a4032')
const paintWhite = new Color('#ffffff')
const beamPitch = 1.95
const beamHalf = 0.33
const wallHalf = 0.25
const stepRise = 0.15
const east = new Vector3(1, 0, 0)
const south = new Vector3(0, 0, 1)

/** The avenue overpass, the tram bridge and the stairs up to them, after photos 548904689620181 and 509375963537610 */
export function addBridges({ area, parts }: { area: Area; parts: StreetParts }) {
  for (const deck of area.street.decks) {
    if (deck.kind === 'stairs') addSteps({ parts, deck })
    if (deck.kind === 'slabs') addTrackSlabs({ parts, deck })
    for (const strip of stripsOf(deck)) addStrip({ parts, deck, strip })
  }
  for (const wall of area.street.masonry) addWall({ parts, wall })
  addColumns({ area, parts })
  addLaneLines({ area, parts })
}

function stripsOf(deck: Deck): Strip[] {
  const { kind, thickness: depth } = deck
  if (kind === 'wing') return [{ material: 'deck', colour: pavement, corners: [[1, 0, 0], [0, 0, 0]] }, { material: 'plaster', colour: white, corners: [[0, 0, 0], [0, 0, -depth]] }, { material: 'plaster', colour: white, corners: [[1, 0, -depth], [1, 0, 0]] }]
  if (kind === 'lane') return [{ material: 'deck', colour: asphalt, corners: [[1, 0, 0], [0, 0, 0]] }]
  // the west stairs stand between two walls of their own
  if (kind === 'stairs' && deck.look !== 'steel') return []
  if (kind === 'stairs') return [...cheekOf(0), ...cheekOf(1)]
  // platforms and the bridge over the tracks are drawn with the railway
  if (kind === 'slabs' || kind === 'platform') return []
  if (kind === 'ballast') return ribbonOf({ material: 'gravel', colour: ballast, side: ballast, depth })
  if (kind === 'apron') return ribbonOf({ material: 'plaster', colour: smoothConcrete, side: smoothConcrete, depth })
  if (kind === 'path') return [...ribbonOf({ material: 'deck', colour: path, side: kerb, depth }), ...kerbOf({ edge: 0, height: 0.03 })]
  // photo 198690105244472: raised footways beside the ballast, each with a kerb
  if (kind === 'walkway') return [...ribbonOf({ material: 'deck', colour: slab, side: kerb, depth }), ...kerbOf({ edge: 0, height: 0.03 }), ...kerbOf({ edge: 1, height: 0.03 })]
  const [first, last] = [deck.sections[0], deck.sections[deck.sections.length - 1]]
  const width = Math.min(first[2] - first[0], last[2] - last[0])
  const beams = Math.floor((width - 2) / beamPitch)
  const lift = kind === 'avenue' ? 0.12 : 0
  return [
    { material: 'deck', colour: kind === 'avenue' ? asphalt : slab, corners: [[1, 0, 0], [0, 0, 0]] },
    // the cornice stands out a little above the inclined side of the slab
    { material: 'plaster', colour: white, corners: [[0, 0, lift], [0, -0.16, lift], [0, -0.16, lift - 0.24], [0, 0, lift - 0.28], [0, 0.3, -depth * 0.62], [0, 1.1, -depth * 0.62]] },
    { material: 'plaster', colour: white, corners: [[1, 1.1, -depth * 0.62], [1, 0.3, -depth * 0.62], [1, 0, lift - 0.28], [1, -0.16, lift - 0.24], [1, -0.16, lift], [1, 0, lift]] },
    { material: 'plaster', colour: underside, corners: [[0, 1.1, -depth * 0.62], ...Array.from({ length: beams }, (_, i) => beamCorners({ middle: 1.1 + ((width - 2.2) * (i + 0.5)) / beams, depth })).flat(), [1, 1.1, -depth * 0.62]] },
  ]
}

/** Flat strip with straight sides that reach into the ground */
function ribbonOf({ material, colour, side, depth }: { material: StreetMaterial; colour: Color; side: Color; depth: number }): Strip[] {
  const sideMaterial = material === 'gravel' ? 'gravel' : 'plaster'
  return [{ material, colour, corners: [[1, 0, 0], [0, 0, 0]] }, { material: sideMaterial, colour: side, corners: [[0, 0, 0], [0, 0, -depth]] }, { material: sideMaterial, colour: side, corners: [[1, 0, -depth], [1, 0, 0]] }]
}

/** Kerbstone on an edge of a strip */
function kerbOf({ edge, height }: { edge: 0 | 1; height: number }): Strip[] {
  const corners: Corner[] = [[edge, 0.13, 0], [edge, 0.13, height], [edge, -0.01, height], [edge, -0.01, 0]]
  return [{ material: 'plaster', colour: kerb, corners: edge === 0 ? corners : corners.reverse() }]
}

function beamCorners({ middle, depth }: { middle: number; depth: number }): Corner[] {
  return [[0, middle - beamHalf, -depth * 0.62], [0, middle - beamHalf, -depth], [0, middle + beamHalf, -depth], [0, middle + beamHalf, -depth * 0.62]]
}

/** Closed steel beam beside a flight of stairs that carries its handrail (photo 234483818539290) */
function cheekOf(edge: 0 | 1): Strip[] {
  const corners: Corner[] = [[edge, -0.08, -0.32], [edge, -0.08, 0.16], [edge, 0.04, 0.16], [edge, 0.04, -0.32], [edge, -0.08, -0.32]]
  return [{ material: 'metal', colour: brownSteel, corners: edge === 0 ? corners.reverse() : corners, hasEnds: true }]
}

function addStrip({ parts, deck, strip: { material, colour, corners, hasEnds } }: { parts: StreetParts; deck: Deck; strip: Strip }) {
  for (let s = 1; s < deck.sections.length; s++) {
    const [near, far] = [deck.sections[s - 1], deck.sections[s]]
    const builder = parts.at({ material, x: near[0], z: near[1] })
    for (let i = 1; i < corners.length; i++) {
      const [a, b, c, d] = [cornerAt(near, corners[i - 1]), cornerAt(near, corners[i]), cornerAt(far, corners[i]), cornerAt(far, corners[i - 1])]
      builder.quad(a, b, c, d, [0, 0, a.distanceTo(b), a.distanceTo(d)], colour)
    }
  }
  if (!hasEnds) return
  const [first, last] = [deck.sections[0], deck.sections[deck.sections.length - 1]]
  addEnd({ parts, material, colour, corners: corners.slice(0, 4).map((corner) => cornerAt(first, corner)).reverse() })
  addEnd({ parts, material, colour, corners: corners.slice(0, 4).map((corner) => cornerAt(last, corner)) })
}

/** Closes the end of a hollow strip with four corners */
function addEnd({ parts, material, colour, corners: [a, b, c, d] }: { parts: StreetParts; material: StreetMaterial; colour: Color; corners: Vector3[] }) {
  parts.at({ material, x: a.x, z: a.z }).quad(a, b, c, d, [0, 0, a.distanceTo(b), a.distanceTo(d)], colour)
}

function cornerAt([ax, az, bx, bz, y]: number[], [edge, inwards, above]: Corner) {
  const width = Math.hypot(bx - ax, bz - az)
  const t = edge === 0 ? inwards / width : 1 - inwards / width
  return new Vector3(ax + (bx - ax) * t, y + above, az + (bz - az) * t)
}

function addSteps({ parts, deck: { sections, look } }: { parts: StreetParts; deck: Deck }) {
  for (let s = 1; s < sections.length; s++) {
    const [low, high] = [sections[s - 1], sections[s]]
    const count = Math.max(Math.round((high[4] - low[4]) / stepRise), 1)
    const [material, colour]: [StreetMaterial, Color] = look === 'steel' ? ['metal', brownSteel] : ['plaster', slab]
    const builder = parts.at({ material, x: low[0], z: low[1] })
    for (let i = 0; i < count; i++) {
      const [front, back] = [i / count, (i + 1) / count].map((t) => low.map((v, k) => v + (high[k] - v) * t))
      const [bottom, top] = [front[4] - 0.02, back[4] - 0.02]
      const [a, b, c, d] = [new Vector3(front[0], top, front[1]), new Vector3(front[2], top, front[3]), new Vector3(back[2], top, back[3]), new Vector3(back[0], top, back[1])]
      builder.quad(b, a, d, c, [0, 0, 2.8, a.distanceTo(d)], colour)
      builder.quad(b.clone().setY(bottom), a.clone().setY(bottom), a, b, [0, 0, 2.8, stepRise], colour)
    }
  }
}

/** Thick wall along points of x, z, foot and top height: white in the open, sooty where it stands across under a deck */
function addWall({ parts, wall }: { parts: StreetParts; wall: number[][] }) {
  const isAbutment = wall[0][1] === wall[wall.length - 1][1]
  const sides = wall.map((_, i) => wallSide(wall, i))
  let distance = 0
  for (let i = 1; i < wall.length; i++) {
    const [a, b] = [wall[i - 1], wall[i]]
    const next = distance + Math.hypot(b[0] - a[0], b[1] - a[1])
    const builder = parts.at({ material: 'plaster', x: a[0], z: a[1] })
    const colour = isAbutment ? sooty : white
    const [near, far] = [1, -1].map((sign) => {
      const [from, to] = [sides[i - 1], sides[i]].map((side) => side.clone().multiplyScalar(sign * wallHalf))
      return [wallPoint(a, 2, from), wallPoint(b, 2, to), wallPoint(b, 3, to), wallPoint(a, 3, from)]
    })
    // heights in the map count from sea level of the model, so courses and stains run on from piece to piece
    addWallFace({ builder, corners: [near[1], near[0], near[3], near[2]], along: [next, distance], colour })
    addWallFace({ builder, corners: far, along: [distance, next], colour })
    builder.quad(near[3], far[3], far[2], near[2], [0, 0, wallHalf * 2, next - distance], colour)
    if (i === 1) addWallFace({ builder, corners: [near[0], far[0], far[3], near[3]], along: [0, wallHalf * 2], colour })
    if (i === wall.length - 1) addWallFace({ builder, corners: [far[1], near[1], near[2], far[2]], along: [0, wallHalf * 2], colour })
    distance = next
  }
}

function addWallFace({ builder, corners: [a, b, c, d], along: [from, to], colour }: { builder: MeshBuilder; corners: Vector3[]; along: number[]; colour: Color }) {
  builder.triangle(a, b, c, colour, [from, a.y, to, b.y, to, c.y])
  builder.triangle(a, c, d, colour, [from, a.y, to, c.y, from, d.y])
}

/** Direction square to the wall at one of its points */
function wallSide(wall: number[][], i: number) {
  const [before, after] = [wall[Math.max(i - 1, 0)], wall[Math.min(i + 1, wall.length - 1)]]
  return new Vector3(after[1] - before[1], 0, before[0] - after[0]).normalize()
}

/** Foot (2) or top (3) of a wall point, moved sideways */
function wallPoint(point: number[], level: 2 | 3, offset: Vector3) {
  return new Vector3(point[0], point[level], point[1]).add(offset)
}

/** Rows of columns with capitals under a beam that carries the slab */
function addColumns({ area, parts }: { area: Area; parts: StreetParts }) {
  const rows = new Map<string, number[][]>()
  for (const column of area.street.columns) {
    const [x, z, half, shape, top] = column
    const foot = new Vector3(x, groundHeight({ area, x, z }) - 0.3, z)
    const height = top - foot.y - 0.7
    const builder = parts.at({ material: 'plaster', x, z })
    if (shape === 2) {
      addWideColumn({ builder, foot, half, height })
      continue
    }
    if (shape === 1) builder.box({ origin: foot, right: east, out: south, min: [-half, 0, -half], max: [half, height, half], colour: sooty })
    else builder.tube({ path: [foot, foot.clone().setY(foot.y + height)], radii: [half, half], sides: 16, colour: sooty })
    builder.box({ origin: foot, right: east, out: south, min: [-half - 0.15, height - 0.35, -half - 0.15], max: [half + 0.15, height, half + 0.15], colour: sooty })
    const key = `${z},${top}`
    rows.set(key, [...(rows.get(key) ?? []), column])
  }
  for (const row of rows.values()) {
    const [first, last] = [row[0], row[row.length - 1]]
    const middle = new Vector3((first[0] + last[0]) / 2, first[4], first[1])
    const half = (last[0] - first[0]) / 2 + 0.7
    parts.at({ material: 'plaster', x: middle.x, z: middle.z }).box({ origin: middle, right: east, out: south, min: [-half, -0.7, -0.5], max: [half, 0.05, 0.5], colour: sooty })
  }
}

/** Thick eight-sided column whose capital widens in steps up to the slab (photo 853622735278528) */
function addWideColumn({ builder, foot, half, height }: { builder: MeshBuilder; foot: Vector3; half: number; height: number }) {
  const top = height + 0.72
  const path = [0, top - 1.5, top - 1.1, top - 1.1, top - 0.55, top - 0.55, top].map((y) => foot.clone().setY(foot.y + y))
  builder.tube({ path, radii: [half, half, half * 1.5, half * 1.8, half * 1.9, half * 2.4, half * 2.4], sides: 8, colour: white })
}

function addLaneLines({ area, parts }: { area: Area; parts: StreetParts }) {
  for (const [x, z, dx, dz, length, width] of area.street.deckMarks) {
    const [a, b, c, d] = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([l, w]) => paintPoint({ area, x: x + (dx * l * length - dz * w * width) / 2, z: z + (dz * l * length + dx * w * width) / 2 }))
    parts.at({ material: 'paint', x, z }).quad(a, b, c, d, [0, 0, length, width], paintWhite)
  }
}

function paintPoint({ area, x, z }: { area: Area; x: number; z: number }) {
  return new Vector3(x, floorHeight({ area, x, z }) + 0.012, z)
}
