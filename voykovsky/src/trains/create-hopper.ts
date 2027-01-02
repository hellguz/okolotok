import { Vector3 } from 'three/webgpu'
import type { GlyphSet } from '../signs/glyph-set'
import type { PaintName } from '../trams/tram-paints'
import { TramParts } from '../trams/tram-parts'
import { addEndLadder } from './add-end-ladder'
import { addFreightFrame } from './add-freight-frame'
import { addWagonNumber } from './add-wagon-number'
import { loftRings } from './loft-rings'

const length = 14.72
const body = { half: 6.3, foot: 3.9, wide: 1.55, low: 1.25, knee: 2.3, high: 3.95, roof: 4.45 }
const paints: PaintName[] = ['wagonGrey', 'wagonGreen', 'wagonBeige']

/** Covered hopper for grain: sloping ends, ribbed sides, funnels below and hatches along the roof */
export function createHopper({ glyphs, design }: { glyphs: GlyphSet; design: number }) {
  const parts = new TramParts()
  const paint = paints[design % paints.length]
  const { half, foot, wide, low, knee, high, roof } = body
  addFreightFrame({ parts, length, bogie: 5.25 })
  parts.use({ paint })
  for (const side of [-1, 1]) {
    const z = side * wide
    parts.flat({ corners: [new Vector3(-foot, low, z), new Vector3(foot, low, z), new Vector3(half, knee + 0.6, z), new Vector3(-half, knee + 0.6, z)], normal: new Vector3(0, 0, side) })
    parts.flat({ corners: [new Vector3(-half, knee + 0.6, z), new Vector3(half, knee + 0.6, z), new Vector3(half, high, z), new Vector3(-half, high, z)], normal: new Vector3(0, 0, side) })
    // ends slope inwards so that the grain runs out
    parts.flat({ corners: [new Vector3(side * foot, low, -wide), new Vector3(side * foot, low, wide), new Vector3(side * half, knee + 0.6, wide), new Vector3(side * half, knee + 0.6, -wide)], normal: new Vector3(side * 0.56, -0.83, 0) })
    parts.flat({ corners: [new Vector3(side * half, knee + 0.6, -wide), new Vector3(side * half, knee + 0.6, wide), new Vector3(side * half, high, wide), new Vector3(side * half, high, -wide)], normal: new Vector3(side, 0, 0) })
    const rib = [z, z + side * 0.07].sort((a, b) => a - b)
    for (let k = 0; k <= 12; k++) {
      const x = -half + 0.04 + (k * (half * 2 - 0.08)) / 12
      const base = Math.abs(x) <= foot ? low : low + ((Math.abs(x) - foot) / (half - foot)) * (knee + 0.6 - low)
      parts.box({ min: [x - 0.035, base, rib[0]], max: [x + 0.035, high, rib[1]], bevel: 0.012 })
    }
    parts.box({ min: [-half, high - 0.1, rib[0]], max: [half, high + 0.03, rib[1]], bevel: 0.015 })
    parts.box({ min: [-half, low - 0.02, rib[0]], max: [half, low + 0.14, rib[1]], bevel: 0.015 })
    // posts carry the overhanging ends
    for (const u of [-1.2, 1.2]) parts.box({ min: [side * (half - 0.08) - 0.05, 1.24, u - 0.05], max: [side * (half - 0.08) + 0.05, knee + 0.7, u + 0.05] })
  }
  addRoof({ parts, paint, high, roof })
  parts.use({ paint: 'under' })
  for (const x of [-2.6, 0, 2.6]) addFunnel({ parts, x })
  parts.use({ paint: 'iron' })
  for (const side of [-1, 1]) addEndLadder({ parts, at: new Vector3(side * (half + 0.08), 0, side * 0.9), along: new Vector3(0, 0, 1), low: 1.3, high: 4.3 })
  addWagonNumber({ parts, glyphs, number: ['95740128', '94263517', '95108634'][design % 3], x: 3.6, y: 3.5, z: wide + 0.066, height: 0.24 })
  return { painted: parts.build(), glass: undefined }
}

function addRoof({ parts, paint, high, roof }: { parts: TramParts; paint: PaintName; high: number; roof: number }) {
  const { half, wide } = body
  const bow = Array.from({ length: 17 }, (_, k) => {
    const angle = (k / 16) * Math.PI
    return [Math.cos(angle) * wide, high + Math.sin(angle) ** 0.8 * (roof - high)]
  })
  loftRings({ parts, rings: [-half, 0, half].map((x) => bow.map(([z, y]) => new Vector3(x, y, z))), middle: new Vector3(0, 2, 0), isClosed: false, paintOf: () => paint })
  for (const side of [-1, 1]) for (let k = 1; k < bow.length; k++) {
    const [[z0, y0], [z1, y1]] = [bow[k - 1], bow[k]]
    const [a, b] = [new Vector3(side * half, high, z0), new Vector3(side * half, high, z1)]
    parts.flat({ corners: [a, b, b.clone().setY(y1), a.clone().setY(y0)], normal: new Vector3(side, 0, 0) })
  }
  for (const x of [-4.2, -1.4, 1.4, 4.2]) {
    parts.use({ paint })
    parts.tube({ path: [new Vector3(x, roof - 0.08, 0), new Vector3(x, roof + 0.1, 0)], radius: 0.33, sides: 20, hasEnds: true })
    parts.use({ paint: 'iron' })
    parts.box({ min: [x - 0.4, roof + 0.1, -0.03], max: [x + 0.4, roof + 0.14, 0.03] })
  }
  parts.use({ paint: 'roof' })
  for (const z of [-0.62, 0.62]) parts.box({ min: [-half + 0.1, roof - 0.06, z - 0.16], max: [half - 0.1, roof - 0.02, z + 0.16] })
}

function addFunnel({ parts, x }: { parts: TramParts; x: number }) {
  const [top, base] = [[[-1.2, -1.45], [1.2, -1.45], [1.2, 1.45], [-1.2, 1.45]], [[-0.35, -0.55], [0.35, -0.55], [0.35, 0.55], [-0.35, 0.55]]]
  for (let k = 0; k < 4; k++) {
    const next = (k + 1) % 4
    const corners = [[top[k], 1.26], [top[next], 1.26], [base[next], 0.45], [base[k], 0.45]] as const
    const [a, b, c, d] = corners.map(([[u, z], y]) => new Vector3(x + u, y, z))
    parts.flat({ corners: [a, b, c, d], normal: new Vector3([0, 1, 0, -1][k], -0.7, [-1, 0, 1, 0][k]).normalize() })
  }
}
