import { Color, Vector3 } from 'three/webgpu'
import type { Face } from '../geometry/face'
import type { MeshBuilder } from '../geometry/mesh-builder'
import type { FacadeJob, Finish } from './facade-job'

const mast = new Color('#6b2a26')
const flagColour = new Color('#a8332c')
const medallion = new Color('#d9cfba')
const cone = [[0, 0.62], [0.08, 0.62], [0.12, 0.34], [0.2, 0.3], [0.26, 0.8], [0.4, 1], [0.56, 0.94], [0.74, 0.7], [0.9, 0.36], [1, 0.03]]
/** Woven basket that opens to its rim */
const basket = [[0, 0.95], [0.06, 0.95], [0.07, 0.74], [0.4, 0.8], [0.62, 0.86], [0.64, 1], [0.7, 0.98], [0.72, 0.9], [0.97, 1.05], [1, 1.05], [1, 0.8], [0.8, 0.02]]
const ball = [[0, 0.8], [0.1, 0.8], [0.16, 0.45], [0.24, 0.5], [0.36, 0.86], [0.56, 1], [0.76, 0.86], [0.92, 0.5], [1, 0.02]]

interface Part { job: FacadeJob; finish: Finish; y: number }

/** Gables, round pediments, urns, a flag and open belvederes above a wall; y is the roof edge */
export function addRoofline({ job, finish, y }: Part) {
  const { side, face } = job
  const line = side?.roofline
  if (side?.attic) addStep({ job, finish, y, half: (face.length * side.attic.share) / 2, height: side.attic.height })
  if (!line) return
  for (const { at, width, height, depth } of line.gables ?? []) addGable({ job, finish, y, u: at * face.length, half: width / 2, height, depth })
  for (const { at, width, height, shoulder } of line.roundGables ?? []) addRoundGable({ job, finish, y, u: at * face.length, half: width / 2, height, shoulder })
  const { pediment, urn, flag } = line.sizes ?? {}
  for (const at of line.pediments ?? []) addPediment({ job, finish, y: y + (pediment?.foot ?? 0), u: at * face.length, half: pediment?.half, rise: pediment?.rise, rays: pediment?.rays })
  for (const at of line.urns ?? []) urn ? addPineCone({ job, y: y + urn.foot, u: at * face.length, height: urn.height, radius: urn.radius }) : addUrn({ job, finish, y, u: at * face.length })
  for (const { at, foot, ...shape } of line.shells ?? []) addShell({ job, y: y + foot, u: at * face.length, ...shape })
  if (line.flag) addFlag({ job, finish, y: y + (flag?.foot ?? 0), u: line.flag * face.length, height: flag?.height })
  if (!line.belvederes) return
  const { width, at, foot = 0, ...shape } = line.belvederes
  for (const u of at?.map((share) => share * face.length) ?? [0.6, face.length - width - 0.6]) addBelvedere({ job, y: y + foot, u, width, below: foot, ...shape })
}

function addStep({ job: { face, layers }, finish, y, half, height }: Part & { half: number; height: number }) {
  const u = face.length / 2
  face.box({ builder: layers[finish.skin], min: [u - half, y - 0.3, -3], max: [u + half, y + height, 0.02], colour: finish.wall, hasBack: true })
  face.box({ builder: layers.plaster, min: [u - half - 0.2, y + height, -3.2], max: [u + half + 0.2, y + height + 0.25, 0.3], colour: finish.base, hasBack: true })
}

function addGable({ job: { face, layers, accent, building }, finish, y, u, half, height, depth = Math.max(half * 1.1, 3) }: Part & { u: number; half: number; height: number; depth?: number }) {
  const back = -depth
  const roof = new Color(building.roofColour)
  const eaves = half + 0.35
  layers[finish.skin].triangle(face.point(u - half, y - 0.1, 0.03), face.point(u + half, y - 0.1, 0.03), face.point(u, y + height, 0.03), finish.wall, [u - half, 0, u + half, 0, u, height])
  const [front, ridge] = [0.45, y + height + 0.1]
  layers.roofMetal.quad(face.point(u - eaves, y, front), face.point(u, ridge, front), face.point(u, ridge, back), face.point(u - eaves, y, back), [0, 0, half, -back], roof)
  layers.roofMetal.quad(face.point(u, ridge, front), face.point(u + eaves, y, front), face.point(u + eaves, y, back), face.point(u, ridge, back), [0, 0, half, -back], roof)
  for (const side of [-1, 1]) {
    const [low, high] = [face.point(u + side * eaves, y - 0.15, 0.4), face.point(u, ridge - 0.12, 0.4)]
    layers.plaster.tube({ path: side < 0 ? [low, high] : [high, low], radii: [0.17, 0.17], sides: 4, colour: accent })
  }
}

/** Upright wall on the roof edge: straight sides up to the shoulder, a flat arch above them and a metal strip on top */
function addRoundGable({ job: { face, layers, accent }, finish, y, u, half, height, shoulder }: Part & { u: number; half: number; height: number; shoulder: number }) {
  const steps = 16
  const back = -0.45
  const arch = Array.from({ length: steps + 1 }, (_, k) => {
    const turn = Math.PI * (1 - k / steps)
    return [u + Math.cos(turn) * half, y + shoulder + Math.sin(turn) * (height - shoulder)]
  })
  const outline = [[u - half, y - 0.1], ...arch, [u + half, y - 0.1]]
  for (let k = 1; k < outline.length; k++) {
    const [[u0, y0], [u1, y1]] = [outline[k - 1], outline[k]]
    layers[finish.skin].triangle(face.point(u, y - 0.1, 0.03), face.point(u1, y1, 0.03), face.point(u0, y0, 0.03), finish.wall, [u, 0, u1, y1 - y, u0, y0 - y])
    layers.plaster.triangle(face.point(u, y - 0.1, back), face.point(u0, y0, back), face.point(u1, y1, back), finish.wall)
    layers.plaster.quad(face.point(u0, y0, 0.12), face.point(u1, y1, 0.12), face.point(u1, y1, back - 0.08), face.point(u0, y0, back - 0.08), [0, 0, 0.6, 0.6], accent)
    layers.plaster.quad(face.point(u0, y0 - 0.18, 0.12), face.point(u1, y1 - 0.18, 0.12), face.point(u1, y1, 0.12), face.point(u0, y0, 0.12), [0, 0, 0.6, 0.18], accent)
  }
}

/** Half-round gable with a medallion */
function addPediment({ job: { face, layers: { plaster }, accent }, finish, y, u, half = 2.4, rise = 2.6, rays = 0 }: Part & { u: number; half?: number; rise?: number; rays?: number }) {
  const steps = 12
  const spot = (k: number, scale: number, d: number) => face.point(u - Math.cos((k / steps) * Math.PI) * half * scale, y + Math.sin((k / steps) * Math.PI) * rise * scale, d)
  for (let k = 0; k < steps; k++) {
    plaster.triangle(face.point(u, y, 0.1), spot(k + 1, 1, 0.1), spot(k, 1, 0.1), finish.wall)
    plaster.triangle(face.point(u, y, -0.5), spot(k, 1, -0.5), spot(k + 1, 1, -0.5), finish.wall)
    plaster.quad(spot(k, 1.08, 0.3), spot(k + 1, 1.08, 0.3), spot(k + 1, 1.08, -0.5), spot(k, 1.08, -0.5), [0, 0, 0.6, 0.8], accent)
    plaster.quad(spot(k, 0.9, 0.3), spot(k + 1, 0.9, 0.3), spot(k + 1, 1.08, 0.3), spot(k, 1.08, 0.3), [0, 0, 0.6, 0.3], accent)
  }
  if (rays) return addFan({ plaster, face, u, y: y + rise * 0.4, size: half * 0.5, rays, accent })
  plaster.tube({ path: [0.1, 0.28, 0.3].map((d) => face.point(u, y + rise * 0.42, d)), radii: [0.75, 0.75, 0.02], sides: 14, colour: medallion })
}

/** Ring of flutes round a sunken field with a small cube in its middle */
function addFan({ plaster, face, u, y, size, rays, accent }: { plaster: MeshBuilder; face: Face; u: number; y: number; size: number; rays: number; accent: Color }) {
  const ring = (radius: number, depth: (k: number) => number) => Array.from({ length: rays * 2 }, (_, k) => {
    const turn = -(k / rays) * Math.PI
    return face.point(u + Math.cos(turn) * radius * size, y + Math.sin(turn) * radius * size, depth(k))
  })
  const points = [ring(1.2, () => 0.1), ring(1.16, () => 0.26), ring(1.06, () => 0.26), ring(1.02, (k) => (k % 2 ? 0.24 : 0.12)), ring(0.5, (k) => (k % 2 ? 0.16 : 0.1)), ring(0.44, () => 0.12), ring(0.05, () => 0.12)]
  plaster.grid({ points: points.toReversed(), colour: accent, isClosed: true })
  face.box({ builder: plaster, min: [u - 0.17, y - 0.17, 0.1], max: [u + 0.17, y + 0.17, 0.4], colour: accent })
}

/** Fan of flutes with a scroll at its outer foot; lean moves its top along the wall */
function addShell({ job: { face, layers: { plaster }, accent }, y, u, radius, height = radius, lean = 0 }: { job: FacadeJob; y: number; u: number; radius: number; height?: number; lean?: number }) {
  const steps = 18
  const fan = (depth: number, flute: number) => [0.08, 0.55, 1].map((share) => Array.from({ length: steps + 1 }, (_, k) => {
    const turn = (k / steps) * Math.PI
    const up = Math.sin(turn) * height * share
    return face.point(u + Math.cos(turn) * radius * share + (up / height) * lean, y + up, depth + (k % 2 ? flute * share : 0))
  }))
  plaster.grid({ points: fan(0.02, 0.12), colour: accent })
  plaster.grid({ points: fan(-0.14, 0).map((row) => row.reverse()), colour: accent })
  if (!lean) return
  const middle = u - Math.sign(lean) * radius * 0.62
  plaster.tube({ path: [-0.1, 0.24, 0.3].map((d) => face.point(middle, y + radius * 0.5, d)), radii: [radius * 0.5, radius * 0.5, radius * 0.18], sides: 14, colour: accent })
}

function addUrn({ job: { face, layers: { plaster }, accent }, y, u }: Part & { u: number }) {
  plaster.tube({ path: [0, 0.9, 0.95, 1.25, 1.7, 1.85, 2.2].map((rise) => face.point(u, y + rise, -0.2)), radii: [0.3, 0.3, 0.14, 0.4, 0.3, 0.12, 0.02], sides: 8, colour: accent })
}

/** Egg-shaped cone on a round foot */
function addPineCone({ job: { face, layers: { plaster }, accent }, y, u, height, radius }: { job: FacadeJob; y: number; u: number; height: number; radius: number }) {
  addTurned({ builder: plaster, face, spot: [u, y, -0.3], height, radius, profile: cone, colour: accent })
}

/** Body turned around an upright axis; the profile holds shares of the height and of the radius, flute the depth of its upright grooves */
function addTurned({ builder, face, spot: [u, y, d], height, radius, profile, colour, flute = 0 }: { builder: MeshBuilder; face: Face; spot: number[]; height: number; radius: number; profile: number[][]; colour: Color; flute?: number }) {
  const sides = flute ? 24 : 12
  const turns = Array.from({ length: sides }, (_, i) => [-(i / sides) * Math.PI * 2, i % 2 ? 1 - flute : 1])
  builder.grid({ points: profile.map(([up, share]) => turns.map(([angle, groove]) => face.point(u + Math.cos(angle) * share * radius * groove, y + up * height, d + Math.sin(angle) * share * radius * groove))), colour, isClosed: true })
}

/** Posts with balls between the vases of a belvedere, with garlands hanging from post to post */
function addGarlands({ builder, face, stops, y, d, colour }: { builder: MeshBuilder; face: Face; stops: number[]; y: number; d: number; colour: Color }) {
  for (const u of stops.slice(1, -1)) {
    face.box({ builder, min: [u - 0.42, y, d - 0.4], max: [u + 0.42, y + 0.72, d + 0.4], colour, hasBack: true })
    addTurned({ builder, face, spot: [u, y + 0.72, d], height: 0.58, radius: 0.27, profile: ball, colour })
  }
  for (let i = 1; i < stops.length; i++) {
    const [from, to] = [stops[i - 1] + 0.4, stops[i] - 0.4]
    const path = Array.from({ length: 9 }, (_, k) => face.point(from + ((to - from) * k) / 8, y + 0.62 - Math.sin((k / 8) * Math.PI) * 0.42, d + 0.28))
    builder.tube({ path, radii: [0.07, 0.11, 0.09, 0.14, 0.11, 0.14, 0.09, 0.11, 0.07], sides: 6, colour })
  }
}

/** Basket of fruit on a square post */
function addVase({ builder, face, spot: [u, y, d], height, radius, colour }: { builder: MeshBuilder; face: Face; spot: number[]; height: number; radius: number; colour: Color }) {
  const post = height * 0.3
  face.box({ builder, min: [u - radius * 1.12, y, d - radius * 1.12], max: [u + radius * 1.12, y + post, d + radius * 1.12], colour, hasBack: true })
  addTurned({ builder, face, spot: [u, y + post, d], height: height - post, radius, profile: basket, colour, flute: 0.1 })
}

function addFlag({ job: { face, layers: { metal } }, y, u, height = 5 }: Part & { u: number; height?: number }) {
  metal.tube({ path: [face.point(u, y, -0.6), face.point(u, y + height, -0.6)], radii: [height * 0.01, 0.03], sides: 5, colour: mast })
  face.box({ builder: metal, min: [u, y + height - 1.3, -0.62], max: [u + 1.8, y + height - 0.1, -0.6], colour: flagColour, hasBack: true })
}

/** Open roof pavilion: square columns on a base, a deep slab and urns on its corners */
function addBelvedere({ job, y, u, width, depth, height, columns: count = 4, pier = 0.7, mast: mastHeight = 3.4, cornice = 0.4, urn = 1.6, urnRadius, cornerPier = pier, hasGarlands = false, below = 0 }: { job: FacadeJob; y: number; u: number; width: number; depth: number; height: number; columns?: number; pier?: number; mast?: number; cornice?: number; urn?: number; urnRadius?: number; cornerPier?: number; hasGarlands?: boolean; below?: number }) {
  const { face, layers: { plaster: builder, metal }, building } = job
  const colour = new Color(building.trim)
  const [front, back] = [-1, -1 - depth]
  face.box({ builder, min: [u, y - below - 0.6, back], max: [u + width, y + 1, front], colour, hasBack: true })
  const inset = cornerPier / 2 + 0.1
  const spots = Array.from({ length: count }, (_, i) => inset + (i * (width - inset * 2)) / (count - 1))
  const rows = [front - inset, back + inset]
  const middleRows = [1, 2].map((i) => front - inset - (i * (depth - inset * 2)) / 3)
  const columns = [...spots.flatMap((s) => rows.map((d) => [s, d])), ...middleRows.flatMap((d) => [spots[0], spots[count - 1]].map((s) => [s, d]))]
  const slab = y + height - 1.1
  const top = slab + 0.7 + cornice
  for (const [s, d] of columns) {
    const isCorner = rows.includes(d) && (s === spots[0] || s === spots[count - 1])
    const half = (isCorner ? cornerPier : pier) / 2
    face.box({ builder, min: [u + s - half, y + 1, d - half], max: [u + s + half, slab, d + half], colour, hasBack: true })
  }
  face.box({ builder, min: [u, slab, back], max: [u + width, slab + 0.7, front], colour, hasBack: true })
  face.box({ builder, min: [u - 0.4, slab + 0.7, back - 0.4], max: [u + width + 0.4, top, front + 0.4], colour, hasBack: true })
  const isWide = urnRadius !== undefined
  for (const s of [0.4, width - 0.4]) for (const d of [front - 0.4, back + 0.4]) {
    if (!isWide) builder.tube({ path: [0, 0.31, 0.56, 0.81, 1].map((share): Vector3 => face.point(u + s, top + share * urn, d)), radii: [0.15, 0.35, 0.3, 0.1, 0.02], sides: 8, colour })
    else addVase({ builder, face, spot: [u + s, top, d], height: urn, radius: urnRadius, colour })
  }
  if (hasGarlands) for (const d of [front - 0.4, back + 0.4]) addGarlands({ builder, face, stops: [0.4, ...spots.slice(1, -1), width - 0.4].map((s) => u + s), y: top, d, colour })
  if (mastHeight) metal.tube({ path: [face.point(u + width / 2, top, (front + back) / 2), face.point(u + width / 2, top + mastHeight, (front + back) / 2)], radii: [0.09, 0.05], sides: 5, colour: mast })
}
