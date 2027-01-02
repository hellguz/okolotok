import { Color } from 'three/webgpu'
import type { Area, StreetDetailKind } from '../area'
import { floorHeight } from '../floor-height'
import { scatter } from '../scatter'
import { ironRoom } from './iron-room'
import { isWarmCover } from './is-warm-cover'
import type { Spot } from './spot'

type Point3 = [number, number, number]
type Flat = [number, number]
type Flat4 = [Flat, Flat, Flat, Flat]

const steel = new Color('#8f9496')
const dark = new Color('#232527')
const black = new Color('#2a2a2a')
const yellow = new Color('#c9a32c')
const red = new Color('#b3312a')
const white = new Color('#d9d9d5')
const concrete = new Color('#9a978f')
const lit = { red: new Color('#ff3b26'), green: new Color('#2fe08a') }
const unlit = new Color('#14100f')
/** Red of 1 marks covers that stay bare in snow */
const [warm, cold] = [new Color('#ff0000'), new Color('#000000')]
/** Half width, half depth and cell in the texture of the covers */
const covers: Partial<Record<StreetDetailKind, [number, number, number]>> = { manhole: [0.36 * ironRoom, 0.36 * ironRoom, 0], hatch: [0.38 * ironRoom, 0.38 * ironRoom, 1], drain: [0.21, 0.4, 2], tactile: [0.3, 0.3, 3] }
const tar = new Color('#2c2c2d')
const freshAsphalt = new Color('#4b4b4c')
/** Bends of a metre of crack, whose ends stay in line so that the pieces join up */
const crackBends = 9
/** Metres that a bend leaves the line, and the half width of the crack */
const crackSway = 0.03
const crackHalf = 0.009
const patchSides = 12
const sunkKerb: Flat4 = [[-0.075, 0.5], [0.075, 0.5], [0.075, -0.5], [-0.075, -0.5]]
const cells = 4
const boomPieces = 6

/** One small thing on the ground or at the kerb */
export function addStreetDetail({ area, kind, spot }: { area: Area; kind: StreetDetailKind; spot: Spot }) {
  const cover = covers[kind]
  if (cover) return addCover({ area, spot, cover, isWarm: isWarmCover({ kind, x: spot.origin.x, z: spot.origin.z }) })
  if (kind === 'bump') return addBump(spot)
  if (kind === 'traffic-light') return addTrafficLight(spot)
  if (kind === 'lift-gate') return addLiftGate(spot)
  if (kind === 'crack') return addCrack({ area, spot })
  if (kind === 'patch') return addPatch({ area, spot })
  if (kind === 'sunk-kerb') return addFlat({ area, spot, corners: sunkKerb, colour: concrete })
  spot.box({ material: 'plaster', min: [-0.9, -0.1, -0.3], max: [0.9, 0.55, 0.3], colour: concrete })
}

function addCrack({ area, spot }: { area: Area; spot: Spot }) {
  const seed = seedOf(spot)
  const bends = Array.from({ length: crackBends + 1 }, (_, i) => bendOf({ seed, i }))
  for (let i = 1; i < bends.length; i++) {
    const [[a, from, p], [b, to, q]] = [bends[i - 1], bends[i]]
    addFlat({ area, spot, corners: [[b - q, to], [b + q, to], [a + p, from], [a - p, from]], colour: tar })
  }
}

/** Side, distance along and half width of one bend */
function bendOf({ seed, i }: { seed: number; i: number }): Point3 {
  const isEnd = i === 0 || i === crackBends
  const along = (i + (isEnd ? 0 : scatter(seed, i + 20) * 0.6 - 0.3)) / crackBends
  return [isEnd ? 0 : (scatter(seed, i) - 0.5) * 2 * crackSway, along * 1.04 - 0.52, crackHalf * (isEnd ? 1 : 0.5 + scatter(seed, i + 100))]
}

/** Mended spot with an uneven edge */
function addPatch({ area, spot }: { area: Area; spot: Spot }) {
  const seed = seedOf(spot)
  const edge = Array.from({ length: patchSides }, (_, i): Flat => {
    const [turn, reach] = [(i / patchSides) * Math.PI * 2, 0.75 + scatter(seed, i) * 0.4]
    return [Math.cos(turn) * 0.42 * reach, -Math.sin(turn) * 0.27 * reach]
  })
  edge.forEach((a, i) => {
    if (i % 2 === 0) addFlat({ area, spot, corners: [[0, 0], a, edge[i + 1], edge[(i + 2) % patchSides]], colour: freshAsphalt })
  })
}

function seedOf({ origin: { x, z } }: Spot) {
  return Math.round(x * 7 + z * 13)
}

function addFlat({ area, spot, corners: [a, b, c, d], colour }: { area: Area; spot: Spot; corners: Flat4; colour: Color }) {
  spot.quad({ material: 'plaster', corners: [onGround({ area, spot, at: a }), onGround({ area, spot, at: b }), onGround({ area, spot, at: c }), onGround({ area, spot, at: d })], colour })
}

function onGround({ area, spot, at: [x, z] }: { area: Area; spot: Spot; at: Flat }): Point3 {
  const place = spot.point([x, 0, z])
  return [x, floorHeight({ area, x: place.x, z: place.z }) - spot.origin.y + 0.008, z]
}

/** Plate that follows the slope of the ground at its corners */
function addCover({ area, spot, cover: [u, w, cell], isWarm }: { area: Area; spot: Spot; cover: [number, number, number]; isWarm: boolean }) {
  const [a, b, c, d] = [[-u, w], [u, w], [u, -w], [-u, -w]].map(([x, z]) => onGround({ area, spot, at: [x, z] }))
  spot.quad({ material: 'iron', corners: [a, b, c, d], uv: [cell / cells, 0, (cell + 1) / cells, 1], colour: isWarm ? warm : cold })
}

/** One metre of a rubber speed bump, half black and half yellow */
function addBump(spot: Spot) {
  for (const [from, to, colour] of [[-0.5, 0, black], [0, 0.5, yellow]] as const) {
    spot.quad({ material: 'plaster', corners: [[from, 0, 0.42], [to, 0, 0.42], [to, 0.055, 0.12], [from, 0.055, 0.12]], colour })
    spot.quad({ material: 'plaster', corners: [[from, 0.055, 0.12], [to, 0.055, 0.12], [to, 0.055, -0.12], [from, 0.055, -0.12]], colour })
    spot.quad({ material: 'plaster', corners: [[from, 0.055, -0.12], [to, 0.055, -0.12], [to, 0, -0.42], [from, 0, -0.42]], colour })
  }
}

/** Post with lights for the cars on its front and for people on the side of the road, which lies to its left */
function addTrafficLight(spot: Spot) {
  spot.tube({ material: 'metal', path: [[0, -0.2, 0], [0, 3.55, 0]], radii: [0.06, 0.05], colour: steel })
  spot.box({ material: 'metal', min: [-0.16, 2.5, 0.06], max: [0.16, 3.42, 0.24], colour: dark })
  for (const [y, colour] of [[3.26, unlit], [2.96, unlit], [2.66, lit.green]] as const) {
    addLamp({ spot, at: [0, y, 0.245], colour })
    spot.box({ material: 'metal', min: [-0.12, y + 0.115, 0.24], max: [0.12, y + 0.135, 0.4], colour: dark })
  }
  spot.box({ material: 'metal', min: [-0.22, 2.15, -0.13], max: [-0.06, 2.72, 0.13], colour: dark })
  for (const [y, colour] of [[2.58, lit.red], [2.3, unlit]] as const) {
    spot.quad({ material: 'glow', corners: [[-0.225, y - 0.09, -0.09], [-0.225, y - 0.09, 0.09], [-0.225, y + 0.09, 0.09], [-0.225, y + 0.09, -0.09]], colour })
  }
}

function addLamp({ spot, at: [u, y, w], colour }: { spot: Spot; at: Point3; colour: Color }) {
  spot.tube({ material: 'glow', path: [[u, y, w - 0.02], [u, y, w], [u, y, w + 0.015]], radii: [0.1, 0.1, 0], sides: 14, colour })
}

/** Gate with its boom raised; whether it is open on a given day is unknown */
function addLiftGate(spot: Spot) {
  spot.box({ material: 'metal', min: [-0.18, -0.1, -0.14], max: [0.18, 1.05, 0.14], colour: yellow })
  for (let i = 0; i < boomPieces; i++) {
    const [a, b] = [i, i + 1].map((k): Point3 => [-0.12 * k, 0.95 + k * 0.62, 0.18])
    spot.tube({ material: 'metal', path: [a, b], radii: [0.045, 0.045], sides: 6, colour: i % 2 ? red : white })
  }
}
