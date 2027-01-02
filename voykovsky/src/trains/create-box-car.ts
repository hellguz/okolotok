import { Vector3 } from 'three/webgpu'
import type { GlyphSet } from '../signs/glyph-set'
import type { PaintName } from '../trams/tram-paints'
import { TramParts } from '../trams/tram-parts'
import { addEndLadder } from './add-end-ladder'
import { addFreightFrame } from './add-freight-frame'
import { addWagonNumber } from './add-wagon-number'
import { loftRings } from './loft-rings'

const length = 16
const body = { half: 7.4, wide: 1.52, low: 1.26, high: 3.75, roof: 4.42 }
const paints: PaintName[] = ['wagonRed', 'wagonGrey', 'wagonGreen']

/** Closed car with corrugated steel sides, a wide sliding door and a rounded roof */
export function createBoxCar({ glyphs, design }: { glyphs: GlyphSet; design: number }) {
  const parts = new TramParts()
  const paint = paints[design % paints.length]
  const { half, wide, low, high } = body
  addFreightFrame({ parts, length, bogie: 5.4 })
  parts.use({ paint })
  parts.box({ min: [-half, low, -wide], max: [half, high, wide] })
  for (const side of [-1, 1]) {
    const z = side * wide
    const rib = [z, z + side * 0.05].sort((a, b) => a - b)
    for (const way of [-1, 1]) for (let k = 0; k < 11; k++) {
      const x = way * (2.25 + k * 0.49)
      parts.box({ min: [x - 0.13, low + 0.18, rib[0]], max: [x + 0.13, high - 0.12, rib[1]], bevel: 0.035 })
    }
    for (const [y0, y1] of [[low - 0.02, low + 0.14], [high - 0.08, high + 0.05]]) parts.box({ min: [-half, y0, rib[0]], max: [half, y1, rib[1] + side * 0.02], bevel: 0.012 })
    addDoor({ parts, side, z })
    parts.use({ paint })
    for (const y of [low + 0.5, low + 1.25, low + 2]) parts.box({ min: [side * half - 0.05, y - 0.1, -wide + 0.08], max: [side * half + 0.05, y + 0.1, wide - 0.08], bevel: 0.03 })
    addEndLadder({ parts, at: new Vector3(side * (half + 0.1), 0, side * 1.1), along: new Vector3(0, 0, 1), low: 1.3, high: 4.1 })
  }
  addRoof({ parts, paint })
  addWagonNumber({ parts, glyphs, number: ['52806194', '28473051', '52319740'][design % 3], x: 4.7, y: 3.2, z: wide + 0.05, height: 0.28 })
  return { painted: parts.build(), glass: undefined }
}

function addDoor({ parts, side, z }: { parts: TramParts; side: number; z: number }) {
  const { low, high } = body
  const leaf = [z + side * 0.05, z + side * 0.1].sort((a, b) => a - b)
  const bar = [z + side * 0.1, z + side * 0.13].sort((a, b) => a - b)
  for (const [from, to] of [[-1.9, -0.01], [0.01, 1.9]]) {
    parts.box({ min: [from, low + 0.1, leaf[0]], max: [to, high - 0.1, leaf[1]], bevel: 0.02 })
    for (const share of [0.12, 0.5, 0.88]) {
      const x = from + (to - from) * share
      parts.box({ min: [x - 0.05, low + 0.16, bar[0]], max: [x + 0.05, high - 0.16, bar[1]], bevel: 0.01 })
    }
  }
  parts.use({ paint: 'iron' })
  for (const y of [low + 0.05, high - 0.04]) parts.box({ min: [-2, y - 0.035, bar[0]], max: [3.9, y + 0.035, bar[1]] })
  parts.tube({ path: [new Vector3(-0.12, low + 0.7, z + side * 0.15), new Vector3(-0.12, low + 1.5, z + side * 0.15)], radius: 0.018, sides: 6 })
}

function addRoof({ parts, paint }: { parts: TramParts; paint: PaintName }) {
  const { half, wide, high, roof } = body
  const bow = Array.from({ length: 15 }, (_, k) => [Math.cos((k / 14) * Math.PI) * (wide + 0.04), high + Math.sin((k / 14) * Math.PI) ** 0.85 * (roof - high)])
  loftRings({ parts, rings: [-half - 0.03, 0, half + 0.03].map((x) => bow.map(([z, y]) => new Vector3(x, y, z))), middle: new Vector3(0, 2, 0), isClosed: false, paintOf: () => 'wagonRoof' })
  parts.use({ paint })
  for (const side of [-1, 1]) for (let k = 1; k < bow.length; k++) {
    const [[z0, y0], [z1, y1]] = [bow[k - 1], bow[k]]
    const x = side * half
    parts.flat({ corners: [new Vector3(x, high, z0), new Vector3(x, high, z1), new Vector3(x, y1, z1), new Vector3(x, y0, z0)], normal: new Vector3(side, 0, 0) })
  }
  parts.use({ paint: 'wagonRoof' })
  for (let k = 0; k <= 10; k++) {
    const x = -half + (k * half) / 5
    parts.tube({ path: bow.map(([z, y]) => new Vector3(x, y + 0.005, z)), radius: 0.03, sides: 5 })
  }
}
