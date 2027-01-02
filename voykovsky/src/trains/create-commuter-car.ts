import { Vector3 } from 'three/webgpu'
import type { GlyphSet } from '../signs/glyph-set'
import { addTramLetters } from '../trams/add-tram-letters'
import { TramParts } from '../trams/tram-parts'
import { addCommuterInside } from './add-commuter-inside'
import { addCommuterNose } from './add-commuter-nose'
import { addCommuterSide } from './add-commuter-side'
import { addCoupler } from './add-coupler'
import { addRailBogie } from './add-rail-bogie'
import { addRaisedPantograph } from './add-raised-pantograph'
import { commuterShape, listBays } from './commuter-shape'
import { loftRings } from './loft-rings'

const { end, cab, bogie, wheelbase, half, floor, roof, shoulder, skirt, wire } = commuterShape

/** Car of a modern commuter train with its middle at 0 and its front towards x; design 1 carries a pantograph */
export function createCommuterCar({ glyphs, hasCab, design }: { glyphs: GlyphSet; hasCab: boolean; design: number }) {
  const [parts, glass] = [new TramParts(), new TramParts()]
  const bays = listBays(hasCab)
  const front = hasCab ? cab : end
  for (const side of [-1, 1]) {
    addCommuterSide({ parts, glass, side, bays })
    addSkirt({ parts, side, front })
    addTexts({ parts, glyphs, side, number: hasCab ? '204' : `204-0${design + 2}` })
  }
  addRoof({ parts, front })
  addCommuterInside({ parts, glass, bays, hasCab })
  for (const x of [-bogie, bogie]) addRailBogie({ parts, x, wheelbase, isFreight: false })
  addUnderframe({ parts, front })
  addEnd({ parts, way: -1 })
  if (hasCab) addCommuterNose({ parts, glyphs, text: 'Москва' })
  else addEnd({ parts, way: 1 })
  if (hasCab) addCoupler({ parts, end: 1, reach: 11.1 })
  if (!hasCab && design === 1) addRaisedPantograph({ parts, x: 7.4, roof: roof - 0.02, top: wire, way: -1 })
  return { painted: parts.build(), glass: glass.build() }
}

function addRoof({ parts, front }: { parts: TramParts; front: number }) {
  const bow = [...shoulder, ...shoulder.slice(0, -1).reverse().map(([z, y]) => [-z, y])]
  const rings = [-end, -end / 2, 0, front / 2, front].map((x) => bow.map(([z, y]) => new Vector3(x, y, z)))
  loftRings({ parts, rings, middle: new Vector3(0, 2, 0), isClosed: false, paintOf: (_, column) => (Math.min(column, bow.length - 2 - column) < 2 ? 'trainWhite' : 'trainRoof') })
  // air conditioning with its fans, and boxes of the drive
  for (const [x, length] of [[-4.4, 3], [2.4, 3]]) {
    parts.use({ paint: 'roofBox' })
    parts.box({ min: [x - length / 2, roof - 0.12, -0.95], max: [x + length / 2, roof + 0.24, 0.95], bevel: 0.07 })
    parts.use({ paint: 'grille' })
    for (const u of [-0.75, 0.75]) parts.tube({ path: [new Vector3(x + u, roof + 0.23, 0), new Vector3(x + u, roof + 0.27, 0)], radius: 0.42, sides: 20, hasEnds: true })
    for (const side of [-1, 1]) parts.box({ min: [x - length / 2 + 0.2, roof - 0.02, side * 0.95 - 0.015], max: [x + length / 2 - 0.2, roof + 0.13, side * 0.95 + 0.015] })
  }
  parts.use({ paint: 'roofBox' })
  parts.box({ min: [-0.95, roof - 0.12, -0.6], max: [-0.1, roof + 0.16, 0.6], bevel: 0.05 })
  parts.use({ paint: 'rubber' })
  for (const z of [-1.18, 1.18]) parts.tube({ path: [new Vector3(-end + 0.2, 4.04, z), new Vector3(front - 0.3, 4.04, z)], radius: 0.025, sides: 6 })
}

function addSkirt({ parts, side, front }: { parts: TramParts; side: number; front: number }) {
  // the skirt opens over the wheels
  const pieces = [[-end, -bogie - 1.95], [-bogie + 1.95, bogie - 1.95], [bogie + 1.95, front]].filter(([from, to]) => to - from > 0.3)
  for (const [from, to] of pieces) loftRings({ parts, rings: [from, to].map((x) => skirt.map(([z, y]) => new Vector3(x, y, side * z))), middle: new Vector3(0, 1, 0), isClosed: false, paintOf: () => 'trainTeal' })
  for (const x of [-bogie, bogie]) loftRings({ parts, rings: [Math.max(x - 1.95, -end), Math.min(x + 1.95, front)].map((at) => skirt.slice(0, 2).map(([z, y]) => new Vector3(at, y, side * z))), middle: new Vector3(0, 1, 0), isClosed: false, paintOf: () => 'trainTeal' })
}

function addUnderframe({ parts, front }: { parts: TramParts; front: number }) {
  parts.use({ paint: 'under' })
  parts.box({ min: [-end + 0.05, 0.98, -1.55], max: [front, floor - 0.1, 1.55] })
  for (const [from, to, low] of [[-4.6, -2.4, 0.42], [-2.1, 1.2, 0.36], [1.5, 4.5, 0.42]]) parts.box({ min: [from, low, -1.42], max: [to, 1, 1.42], bevel: 0.05 })
}

/** Flat end with the folding passage to the next car */
function addEnd({ parts, way }: { parts: TramParts; way: number }) {
  const x = way * end
  const rim = [...[...skirt.slice(0, 2)].reverse(), ...shoulder]
  parts.use({ paint: 'trainWhite' })
  for (let i = 1; i < rim.length; i++) {
    const [[z0, y0], [z1, y1]] = [rim[i - 1], rim[i]]
    parts.flat({ corners: [new Vector3(x, y0, -z0), new Vector3(x, y0, z0), new Vector3(x, y1, z1), new Vector3(x, y1, -z1)], normal: new Vector3(way, 0, 0) })
  }
  parts.use({ paint: 'bellows' })
  for (let k = 0; k < 4; k++) {
    const [from, to] = [x + way * k * 0.066, x + way * (k * 0.066 + 0.045)].sort((a, b) => a - b)
    parts.box({ min: [from, 1.12, -0.78], max: [to, 3.42, 0.78], bevel: 0.018 })
  }
  parts.use({ paint: 'iron' })
  const [from, to] = [x - way * 0.4, x + way * 0.26].sort((a, b) => a - b)
  parts.box({ min: [from, 0.92, -0.14], max: [to, 1.1, 0.14], bevel: 0.03 })
}

function addTexts({ parts, glyphs, side, number }: { parts: TramParts; glyphs: GlyphSet; side: number; number: string }) {
  const kit = { parts, glyphs, glass: parts, bones: new Map<string, number>(), isNear: true }
  const right = new Vector3(side, 0, 0)
  parts.use({ paint: 'trainTeal' })
  addTramLetters({ kit, text: number, font: 'sans', middle: new Vector3(-end + 1.2, 1.46, side * (half + 0.004)), right, height: 0.17 })
}
