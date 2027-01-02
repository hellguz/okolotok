import { Vector3 } from 'three/webgpu'
import type { GlyphSet } from '../signs/glyph-set'
import type { PaintName } from '../trams/tram-paints'
import { TramParts } from '../trams/tram-parts'
import { addTramLetters } from '../trams/add-tram-letters'
import { addCoupler } from './add-coupler'
import { addRailBogie } from './add-rail-bogie'
import { addRaisedPantograph } from './add-raised-pantograph'
import { loftRings } from './loft-rings'

const length = 17.4
const half = 1.55
/** Front from the buffer beam up: metres from the middle and height; the windscreen leans back above the belt */
const front = [[8.1, 1.15], [8.16, 1.35], [8.16, 2.3], [8.12, 2.42], [7.72, 3.42], [7.6, 3.6], [7.3, 3.78]]
const roofLine = 3.78
const wire = 5.85

/** Electric freight locomotive for direct current with a cab at both ends; livery and number are invented */
export function createLocomotive({ glyphs }: { glyphs: GlyphSet }) {
  const [parts, glass] = [new TramParts(), new TramParts()]
  for (const x of [-4.1, 4.1]) addRailBogie({ parts, x, wheelbase: 3, isFreight: false })
  for (const side of [-1, 1]) addSide({ parts, glass, side })
  for (const end of [-1, 1]) {
    addFront({ parts, glass, glyphs, end })
    addCoupler({ parts, end, reach: length / 2 })
  }
  addRoof(parts)
  parts.use({ paint: 'under' })
  parts.box({ min: [-8, 1, -1.5], max: [8, 1.2, 1.5] })
  parts.box({ min: [-2.1, 0.38, -1.35], max: [2.1, 1, 1.35], bevel: 0.05 })
  return { painted: parts.build(), glass: glass.build() }
}

/** Metres from the middle to the front at a height */
function reachAt(y: number) {
  const i = Math.max(front.findIndex(([, height]) => height >= y), 1)
  const [[x0, y0], [x1, y1]] = [front[i - 1], front[i]]
  return x0 + ((x1 - x0) * (y - y0)) / (y1 - y0)
}

function addSide({ parts, glass, side }: { parts: TramParts; glass: TramParts; side: number }) {
  const z = side * half
  const levels: { y: number; paint: PaintName }[] = [{ y: 1.15, paint: 'locoGrey' }, { y: 1.35, paint: 'locoGrey' }, { y: 1.7, paint: 'trainYellow' }, { y: 1.8, paint: 'locoGrey' }, { y: 2.3, paint: 'locoGrey' }, { y: 2.42, paint: 'locoGrey' }, { y: 3.42, paint: 'locoGrey' }, { y: 3.6, paint: 'trainRoof' }, { y: 3.78, paint: 'trainRoof' }]
  for (let i = 1; i < levels.length; i++) {
    const [low, high] = [levels[i - 1], levels[i]]
    parts.use({ paint: low.paint })
    parts.flat({ corners: [new Vector3(-reachAt(low.y), low.y, z), new Vector3(reachAt(low.y), low.y, z), new Vector3(reachAt(high.y), high.y, z), new Vector3(-reachAt(high.y), high.y, z)], normal: new Vector3(0, 0, side) })
  }
  const skin = [z, z + side * 0.025].sort((a, b) => a - b)
  for (const end of [-1, 1]) {
    // window of the cab, door with its handrails and steps
    const cab = [end * 6.75, end * 7.45].sort((a, b) => a - b)
    parts.use({ paint: 'seal' })
    parts.box({ min: [cab[0], 2.45, skin[0]], max: [cab[1], 3.2, skin[1]], bevel: 0.01 })
    glass.flat({ corners: [new Vector3(cab[0] + 0.05, 2.5, z + side * 0.027), new Vector3(cab[1] - 0.05, 2.5, z + side * 0.027), new Vector3(cab[1] - 0.05, 3.15, z + side * 0.027), new Vector3(cab[0] + 0.05, 3.15, z + side * 0.027)], normal: new Vector3(0, 0, side) })
    const door = [end * 5.7, end * 6.4].sort((a, b) => a - b)
    parts.use({ paint: 'locoGrey' })
    parts.box({ min: [door[0], 1.32, skin[0]], max: [door[1], 3.25, skin[1]], bevel: 0.012 })
    parts.use({ paint: 'mask' })
    parts.box({ min: [door[0] + 0.14, 2.45, skin[0]], max: [door[1] - 0.14, 3.05, z + side * 0.03 > 0 ? skin[1] + 0.004 : skin[1]] })
    parts.use({ paint: 'steel' })
    for (const x of [door[0] - 0.09, door[1] + 0.09]) parts.tube({ path: [new Vector3(x, 1.35, z + side * 0.07), new Vector3(x, 2.6, z + side * 0.07)], radius: 0.016, sides: 6 })
    parts.use({ paint: 'under' })
    for (const y of [0.45, 0.75, 1.05]) parts.box({ min: [door[0] + 0.05, y, Math.min(side * 1.35, side * 1.62)], max: [door[1] - 0.05, y + 0.03, Math.max(side * 1.35, side * 1.62)] })
  }
  addGrilles({ parts, side, z })
}

function addGrilles({ parts, side, z }: { parts: TramParts; side: number; z: number }) {
  const skin = [z, z + side * 0.018].sort((a, b) => a - b)
  for (let k = 0; k < 5; k++) {
    const x = -4 + k * 2
    parts.use({ paint: 'gap' })
    parts.box({ min: [x - 0.7, 2.55, skin[0]], max: [x + 0.7, 3.3, skin[1]] })
    parts.use({ paint: 'grille' })
    for (let y = 2.6; y < 3.28; y += 0.075) parts.box({ min: [x - 0.68, y, skin[0]], max: [x + 0.68, y + 0.03, z + side * 0.018 > 0 ? skin[1] + 0.015 : skin[1]] })
  }
}

function addFront({ parts, glass, glyphs, end }: { parts: TramParts; glass: TramParts; glyphs: GlyphSet; end: number }) {
  // corners are bent back, so that the front is not a flat board
  const across = [[-half, 0.28], [-1.32, 0.07], [-0.9, 0], [0, 0], [0.9, 0], [1.32, 0.07], [half, 0.28]]
  const paints: PaintName[] = ['under', 'locoRed', 'locoGrey', 'mask', 'locoGrey', 'trainRoof']
  loftRings({ parts, rings: front.map(([x, y]) => across.map(([z, back]) => new Vector3(end * (x - back), y, z))), middle: new Vector3(0, 2, 0), isClosed: false, paintOf: (row) => paints[row] })
  // side walls end where the bent corners begin
  parts.use({ paint: 'locoGrey' })
  const slope = new Vector3(end * 0.93, 0.37, 0).normalize()
  for (const side of [-1, 1]) {
    const [z0, z1] = [side * 0.06, side * 1.24]
    const corners = [[8.05, 2.52, z0], [8.05, 2.52, z1], [7.76, 3.34, z1], [7.76, 3.34, z0]].map(([x, y, z]) => new Vector3(end * (x + 0.03), y, z))
    glass.flat({ corners: [corners[0], corners[1], corners[2], corners[3]], normal: slope })
    addLamp({ parts, end, z: side * 1.08, y: 1.62 })
  }
  parts.use({ paint: 'locoGrey' })
  parts.box({ min: [Math.min(end * 7.2, end * 7.62), 3.72, -0.3], max: [Math.max(end * 7.2, end * 7.62), 4.02, 0.3], bevel: 0.06 })
  parts.use({ paint: 'headLamp' })
  parts.tube({ path: [new Vector3(end * 7.6, 3.88, 0), new Vector3(end * 7.65, 3.88, 0)], radius: 0.13, sides: 20, hasEnds: true })
  parts.use({ paint: 'wagonLetters' })
  const text = { kit: { parts, glyphs, glass: parts, bones: new Map<string, number>(), isNear: true }, text: '2417', font: 'sans' as const }
  addTramLetters({ ...text, middle: new Vector3(end * 8.17, 2.08, 0), right: new Vector3(0, 0, -end), height: 0.2 })
  // the plough
  parts.use({ paint: 'locoRed' })
  parts.box({ min: [Math.min(end * 7.95, end * 8.1), 0.18, -1.45], max: [Math.max(end * 7.95, end * 8.1), 0.78, 1.45], bevel: 0.03 })
}

function addLamp({ parts, end, z, y }: { parts: TramParts; end: number; z: number; y: number }) {
  const x = end * 8.1
  parts.use({ paint: 'lampHousing' })
  parts.box({ min: [x - 0.09, y - 0.13, z - 0.2], max: [x + 0.09, y + 0.13, z + 0.2], bevel: 0.03 })
  for (const [aside, paint] of [[-0.085, 'headLamp'], [0.095, 'tailLamp']] as const) {
    parts.use({ paint })
    const spot = z + Math.sign(z) * aside
    parts.tube({ path: [new Vector3(x + end * 0.08, y, spot), new Vector3(x + end * 0.1, y, spot)], radius: 0.075, sides: 16, hasEnds: true })
  }
}

function addRoof(parts: TramParts) {
  const bow = Array.from({ length: 13 }, (_, k) => [Math.cos((k / 12) * Math.PI) * half, roofLine + Math.sin((k / 12) * Math.PI) ** 0.7 * 0.26])
  loftRings({ parts, rings: [-7.3, 0, 7.3].map((x) => bow.map(([z, y]) => new Vector3(x, y, z))), middle: new Vector3(0, 2, 0), isClosed: false, paintOf: () => 'trainRoof' })
  parts.use({ paint: 'trainRoof' })
  for (const side of [-1, 1]) for (let k = 1; k < bow.length; k++) {
    const [[z0, y0], [z1, y1]] = [bow[k - 1], bow[k]]
    parts.flat({ corners: [new Vector3(side * 7.3, roofLine, z0), new Vector3(side * 7.3, roofLine, z1), new Vector3(side * 7.3, y1, z1), new Vector3(side * 7.3, y0, z0)], normal: new Vector3(side, 0, 0) })
  }
  const top = roofLine + 0.26
  parts.use({ paint: 'roofBox' })
  for (const [from, to] of [[-2.6, -0.3], [0.1, 2.5]]) parts.box({ min: [from, top - 0.1, -0.85], max: [to, top + 0.3, 0.85], bevel: 0.06 })
  addRaisedPantograph({ parts, x: 5, roof: top - 0.02, top: wire, way: -1 })
  addRaisedPantograph({ parts, x: -5, roof: top - 0.02, top: top + 0.62, way: 1 })
  // bar on insulators that joins both pantographs
  parts.use({ paint: 'insulator' })
  for (const x of [-3.6, -1.4, 1.2, 3.6]) parts.tube({ path: [new Vector3(x, top - 0.05, 0.98), new Vector3(x, top + 0.42, 0.98)], radius: 0.05, sides: 8, hasEnds: true })
  parts.use({ paint: 'red' })
  parts.tube({ path: [new Vector3(-4.4, top + 0.44, 0.98), new Vector3(4.4, top + 0.44, 0.98)], radius: 0.022, sides: 6 })
}
