import { Color, Vector3 } from 'three/webgpu'
import type { Face } from '../../geometry/face'
import { addWindowUnit } from '../add-window-unit'
import type { Building } from '../area'
import type { Layer, Layers } from '../facade-job'
import { scatter } from '../scatter'
import { addLogs } from './add-logs'
import { addOpenWall } from './add-open-wall'
import { addVillagePorch } from './add-village-porch'
import { addVillageRoof } from './add-village-roof'
import { addWindowBoards } from './add-window-boards'
import { planVillageHouse, type HousePart } from './plan-village-house'
import type { VillageHouse, VillageWall } from './village-house'

const skins: Record<VillageWall, Layer> = { log: 'timber', boards: 'boards', redBrick: 'redBrick', whiteBrick: 'whiteBrick', siding: 'siding', plaster: 'plaster', facing: 'facing' }
/** Distance between windows, their size, how deep they sit and the height of the sill above the floor */
const wooden = { gap: 2, width: 0.85, height: 1.3, depth: 0.05, sill: 0.75 }
const solid = { gap: 2.9, width: 1.35, height: 1.35, depth: 0.13, sill: 0.85 }
const floorHeight = 2.85
const plinthTop = 0.42
const [doorRoom, porchRoom] = [0.95, 1.7]
const white = new Color('#ffffff')
const gasYellow = new Color('#c99a1f')
const chimneyBrick = new Color('#8d5a45')
const cap = new Color('#4b4d4e')
const dishWhite = new Color('#c9cac6')
const grey = new Color('#8c8a84')

interface House { layers: Layers; building: Building; village: VillageHouse; parts: HousePart[]; ground: number; seed: number; wall: Color; trim: Color; roof: Color }
interface Entrance { face: Face; u: number }

/** Private house of a village: walls of logs, boards, brick or siding, a roof with overhangs, extensions, a porch and what hangs on the walls */
export function addVillageHouse({ layers, building, village, labels }: { layers: Layers; building: Building; village: VillageHouse; labels: Map<string, number[]> }) {
  const { parts, ground } = planVillageHouse({ building, village })
  const house: House = { layers, building, village, parts, ground, seed: scatter(building.id % 9973, 3), wall: new Color(building.wall), trim: new Color(building.trim), roof: new Color(building.roofColour) }
  const front = findFront(house)
  const entrance = findEntrance({ house, front })
  for (const part of parts) {
    part.faces.forEach((face, side) => addWall({ house, part, face, side, entrance: entrance?.face === face ? entrance : undefined }))
    addVillageRoof({ layers, part, skin: village.roof.skin, colour: house.roof, trim: house.trim, hasGutter: village.wall !== 'log' })
  }
  if (entrance) addVillagePorch({ job: { layers, face: entrance.face }, u: entrance.u, floor: ground + plinthTop, ground, kind: village.porch ?? 'none', colour: new Color(village.porchColour ?? building.wall), trim: house.trim, roof: house.roof, isOld: (village.oldWindows ?? 0) > 0.4, seed: house.seed })
  for (let i = 0; i < (village.chimneys ?? 1); i++) addChimney({ house, share: i ? 0.75 : 0.32 })
  addFrontThings({ house, front, labels })
}

/** The wall of the main part that looks the way of the front edge */
function findFront({ building: { rings: [{ points, street }] }, village, parts }: House) {
  const known = village.front ?? street.indexOf(1)
  const lengths = points.map((a, i) => Math.hypot(points[(i + 1) % points.length][0] - a[0], points[(i + 1) % points.length][1] - a[1]))
  const edge = known >= 0 ? known : lengths.indexOf(Math.max(...lengths))
  const [a, b] = [points[edge], points[(edge + 1) % points.length]]
  const away = new Vector3(a[1] - b[1], 0, b[0] - a[0]).negate().normalize()
  const isFlipped = parts[0].faces.every((face) => face.out.dot(away) < 0.3)
  if (isFlipped) throw new Error('A village house has no wall towards its front edge')
  return parts[0].faces.reduce((best, face) => (face.out.dot(away) > best.out.dot(away) ? face : best))
}

/** People enter from the yard, so a side wall is tried before the front */
function findEntrance({ house, front }: { house: House; front: Face }): Entrance | undefined {
  const { faces } = house.parts[0]
  const index = faces.indexOf(front)
  const isGlazed = house.village.porch === 'glazed'
  const room = isGlazed ? porchRoom : doorRoom
  const y = house.ground + 1.5
  for (const face of [1, 3, 0, 2].map((turn) => faces[(index + turn) % 4])) {
    for (const share of [0.7, 0.3, 0.5, 0.85, 0.15]) {
      const u = face.length * share
      if (u < room || u > face.length - room) continue
      if ([-room, 0, room].every((step) => isFree({ house, face, u: u + step, y }))) return { face, u }
    }
  }
  return undefined
}

/** No other part of the house stands before this spot of a wall */
function isFree({ house: { parts }, face, u, y }: { house: House; face: Face; u: number; y: number }) {
  const { x, z } = face.point(u, 0, 0.3)
  return parts.every((part) => {
    if (part.faces.includes(face) || y > part.eaves + part.profile[1][1]) return true
    return part.faces.some((side) => (x - side.origin.x) * side.out.x + (z - side.origin.z) * side.out.z > 0.02)
  })
}

function addWall({ house, part, face, side, entrance }: { house: House; part: HousePart; face: Face; side: number; entrance: Entrance | undefined }) {
  const { layers, village, ground, trim } = house
  const own = part.role === 'extension' ? village.extension : undefined
  const wall = own?.wall ?? village.wall
  const colour = own ? new Color(own.colour) : house.wall
  const isWooden = wall === 'log' || wall === 'boards'
  const shape = isWooden ? wooden : solid
  const job = { layers, face }
  const turn = (side - part.eavesFace + 4) % 4
  const top = part.eaves + (part.form === 'lean' && turn === 2 ? part.profile[1][1] : 0)
  const foot = ground + plinthTop
  face.box({ builder: layers.plinth, min: [-0.05, ground - 0.7, 0], max: [face.length + 0.05, foot, 0.06], colour: new Color(village.plinth ?? '#8a867e') })
  const holes = findHoles({ house, part, face, top, foot, shape, entrance })
  // holes above each other need a wall per storey
  const levels = Math.max(Math.round((top - foot) / floorHeight), 1)
  for (let level = 0; level < levels; level++) {
    const [low, high] = [foot + ((top - foot) * level) / levels, foot + ((top - foot) * (level + 1)) / levels]
    const cuts = holes.filter((hole) => hole[2] >= low && hole[2] < high)
    if (wall === 'log') addLogs({ job, from: low, to: high, holes: cuts, colour, isOdd: side % 2 === 1 })
    else addOpenWall({ job, skin: skins[wall], from: low, to: high, holes: cuts, colour, depth: shape.depth })
  }
  holes.forEach((hole, i) => addHouseWindow({ house, face, hole, isWooden, depth: shape.depth, seed: scatter(house.seed * 91 + side * 7 + i, part.role === 'main' ? 5 : 9) }))
  if (wall === 'boards' || wall === 'siding') for (const [a, b] of [[-0.025, 0.12], [face.length - 0.12, face.length + 0.025]]) face.box({ builder: layers.boards, min: [a, foot, 0], max: [b, top, 0.025], colour: trim })
  if (turn % 2 === 1 && part.form !== 'hip') addGable({ house, part, face, isLeft: turn === 1, wall, colour })
}

function findHoles({ house, part, face, top, foot, shape, entrance }: { house: House; part: HousePart; face: Face; top: number; foot: number; shape: typeof wooden; entrance: Entrance | undefined }) {
  const levels = Math.max(Math.round((top - foot) / floorHeight), 1)
  const count = Math.max(Math.floor((face.length - 0.7) / shape.gap), face.length > 2.1 ? 1 : 0)
  const isSmall = part.role === 'extension'
  const [width, height] = isSmall ? [shape.width * 0.85, shape.height * 0.8] : [shape.width, shape.height]
  const room = house.village.porch === 'glazed' ? porchRoom : house.village.porch === 'open' ? 1.15 : doorRoom
  return Array.from({ length: levels }, (_, level) => Array.from({ length: count }, (_, i) => {
    const u = ((i + 0.5) * face.length) / count
    const low = foot + ((top - foot) * level) / levels + (isSmall ? shape.sill + 0.2 : shape.sill)
    return [u - width / 2, u + width / 2, low, Math.min(low + height, top - 0.28)]
  })).flat().filter(([u0, u1, y0, y1]) => {
    if (y1 - y0 < 0.4 || (entrance && y0 < foot + floorHeight * 0.8 && u1 > entrance.u - room && u0 < entrance.u + room)) return false
    return [u0 - 0.15, u1 + 0.15].every((u) => isFree({ house, face, u, y: y0 }))
  })
}

function addHouseWindow({ house: { layers, village, trim, seed: age }, face, hole, isWooden, depth, seed }: { house: House; face: Face; hole: number[]; isWooden: boolean; depth: number; seed: number }) {
  const isOld = seed * 0.6 + age * 0.4 < (village.oldWindows ?? 0)
  const [u0, u1, y0, y1] = hole
  addWindowUnit({ layers, face, rect: hole, d: -depth + 0.01, age: isOld ? 'wood' : 'white', seed, isRecessed: !isWooden })
  const frames = village.frames ?? 'plain'
  const colour = new Color(village.frameColour ?? '#d9d8d0')
  const job = { layers, face }
  if (frames !== 'none') addWindowBoards({ job, hole, isCarved: frames === 'carved', colour, inlay: new Color(village.inlay ?? '#3f6f8f') })
  else face.box({ builder: layers.metal, min: [u0 - 0.05, y0 - 0.03, -depth], max: [u1 + 0.05, y0, 0.07], colour: trim })
  if (!village.shutters) return
  const leaf = new Color(village.shutters)
  const half = (u1 - u0) / 2
  for (const a of [u0 - 0.14 - half, u1 + 0.14]) {
    face.box({ builder: layers.boards, min: [a, y0, 0], max: [a + half, y1, 0.035], colour: leaf })
    for (const [low, high] of [[0.08, 0.45], [0.53, 0.92]]) face.box({ builder: layers.boards, min: [a + 0.07, y0 + (y1 - y0) * low, 0.035], max: [a + half - 0.07, y0 + (y1 - y0) * high, 0.05], colour: colour.clone().lerp(leaf, 0.35) })
  }
}

/** Wall between the eaves and the roof, with a small window where the attic is high enough */
function addGable({ house, part, face, isLeft, wall: wallBelow, colour }: { house: House; part: HousePart; face: Face; isLeft: boolean; wall: VillageWall; colour: Color }) {
  const { layers, village } = house
  const wall = village.gableSkin ?? wallBelow
  const isWooden = wall === 'log' || wall === 'boards'
  const builder = layers[wall === 'log' ? 'boards' : skins[wall]]
  const tone = village.gable ? new Color(village.gable) : colour
  const line = part.profile.map(([share, height]) => [isLeft ? share * face.length : (1 - share) * face.length, height])
  if (!isLeft) line.reverse()
  for (let i = 1; i < line.length; i++) {
    const [[u, h], [v, k]] = [line[i - 1], line[i]]
    const corners = [[u, 0], [v, 0], [v, k], [u, h]]
    const [a, b, c, d] = corners.map(([at, y]) => face.point(at, part.eaves + y, isWooden ? 0.03 : 0))
    // boards of a gable stand upright
    const [p, q, r, s] = corners.map(([at, y]) => (isWooden ? [y, at] : [at, y]))
    if (k > 0.01) builder.triangle(a, b, c, tone, [...p, ...q, ...r])
    if (h > 0.01) builder.triangle(a, c, d, tone, [...p, ...r, ...s])
  }
  if (isWooden) face.box({ builder: layers.boards, min: [-0.1, part.eaves - 0.12, 0], max: [face.length + 0.1, part.eaves + 0.03, 0.11], colour: house.trim })
  const rise = Math.max(...part.profile.map(([, height]) => height))
  if (part.form === 'lean' || rise < 1.5) return
  const middle = face.length / 2
  const size = part.form === 'broken' ? [0.6, 1.25] : [0.36, Math.min(rise * 0.36, 0.85)]
  const low = part.eaves + (part.form === 'broken' ? 0.75 : rise * 0.2)
  const hole = [middle - size[0], middle + size[0], low, low + size[1]]
  addWindowUnit({ layers, face, rect: hole, d: 0.045, age: (village.oldWindows ?? 0) > 0.5 ? 'wood' : 'white', seed: house.seed * 0.7 + 0.1 })
  addWindowBoards({ job: { layers, face }, hole, isCarved: false, colour: new Color(village.frameColour ?? '#d9d8d0'), inlay: white })
}

function addChimney({ house: { layers, parts: [part] }, share }: { house: House; share: number }) {
  const face = part.faces[part.eavesFace]
  const width = part.faces[(part.eavesFace + 1) % 4].length
  const rise = Math.max(...part.profile.map(([, height]) => height))
  const u = face.length * share
  const d = -width / 2 - 0.45
  const top = part.eaves + rise + 0.65
  face.box({ builder: layers.redBrick, min: [u - 0.22, part.eaves + rise * 0.4, d - 0.22], max: [u + 0.22, top, d + 0.22], colour: chimneyBrick, hasBack: true })
  face.box({ builder: layers.redBrick, min: [u - 0.27, top, d - 0.27], max: [u + 0.27, top + 0.14, d + 0.27], colour: chimneyBrick, hasBack: true })
  const rim = [[-0.33, -0.33], [0.33, -0.33], [0.33, 0.33], [-0.33, 0.33]].map(([a, b]) => face.point(u + a, top + 0.36, d - b))
  const tip = face.point(u, top + 0.56, d)
  rim.forEach((corner, i) => {
    const next = rim[(i + 1) % 4]
    layers.metal.triangle(corner, tip, next, cap, [0, 0, 0.3, 0.3, 0.6, 0])
    layers.metal.triangle(corner, next, tip, cap, [0, 0, 0.6, 0, 0.3, 0.3])
  })
  for (const [a, b] of [[-0.22, -0.22], [0.2, 0.2]]) face.box({ builder: layers.metal, min: [u + a, top + 0.14, d + b], max: [u + a + 0.02, top + 0.37, d + b + 0.02], colour: cap, hasBack: true })
}

/** Address plate, gas riser with its box, dish and electricity bracket */
function addFrontThings({ house: { layers, village, ground, parts: [part], wall }, front, labels }: { house: House; front: Face; labels: Map<string, number[]> }) {
  const lift = village.wall === 'log' ? 0.1 : 0.035
  const uv = village.plate ? labels.get(village.plate) : undefined
  if (village.plate && !uv) throw new Error(`The plate ${village.plate} is not in the label texture`)
  const y = Math.min(ground + 2.45, part.eaves - 0.3)
  if (uv) {
    front.box({ builder: layers.metal, min: [0.2, y - 0.01, 0], max: [1.13, y + 0.142, lift], colour: white })
    front.panel({ builder: layers.sign, rect: [0.21, 1.12, y, y + 0.13], d: lift + 0.004, uv, colour: white })
  }
  if (village.gas) {
    const u = front.length - 0.3
    const pipe = [[u, ground, 0.14], [u, ground + 2.3, 0.14], [u, ground + 2.42, 0.13], [u - 0.9, ground + 2.44, 0.13], [u - 0.9, ground + 2.44, -0.05]].map(([a, b, c]) => front.point(a, b, c))
    layers.metal.tube({ path: pipe, radii: pipe.map(() => 0.022), sides: 6, colour: gasYellow })
    front.box({ builder: layers.metal, min: [u - 0.2, ground + 1.1, 0.02], max: [u + 0.14, ground + 1.55, 0.24], colour: gasYellow })
  }
  if (village.dish) {
    const u = front.length * 0.93
    const centre = front.point(u, part.eaves - 0.45, 0.35)
    const axis = front.out.clone().add(new Vector3(0, 0.45, 0)).normalize()
    const spots = [0, 0.03, 0.09].map((step) => centre.clone().addScaledVector(axis, step))
    layers.metal.tube({ path: spots, radii: [0.02, 0.2, 0.32], sides: 14, colour: dishWhite })
    layers.metal.tube({ path: [front.point(u, part.eaves - 0.75, 0.02), front.point(u, part.eaves - 0.7, 0.3), centre], radii: [0.018, 0.018, 0.018], sides: 5, colour: grey })
    layers.metal.tube({ path: [centre, centre.clone().addScaledVector(axis, 0.36)], radii: [0.01, 0.02], sides: 5, colour: wall.clone().lerp(grey, 0.8) })
  }
}
