import { Vector3 } from 'three/webgpu'
import { createRandom } from '../geometry/create-random'
import type { GlyphSet } from '../signs/glyph-set'
import type { PaintName } from '../trams/tram-paints'
import { TramParts } from '../trams/tram-parts'
import { addEndLadder } from './add-end-ladder'
import { addFreightFrame } from './add-freight-frame'
import { addWagonNumber } from './add-wagon-number'
import { loftRings } from './loft-rings'

const length = 13.92
const body = { half: 6.35, wide: 1.5, low: 1.24, high: 3.32 }
const paints: PaintName[] = ['wagonRed', 'wagonGreen', 'wagonGrey']

/** Open car with ribbed sides; design picks its colour and whether it holds coal or crushed stone */
export function createGondola({ glyphs, design }: { glyphs: GlyphSet; design: number }) {
  const parts = new TramParts()
  const { half, wide, low, high } = body
  addFreightFrame({ parts, length, bogie: 4.33 })
  parts.use({ paint: paints[design % paints.length] })
  for (const side of [-1, 1]) {
    const [near, far] = [side * (wide - 0.03), side * wide].sort((a, b) => a - b)
    parts.box({ min: [-half, low, near], max: [half, high, far] })
    const outer = [side * wide, side * (wide + 0.1)].sort((a, b) => a - b)
    for (const [y0, y1] of [[low, low + 0.16], [high - 0.13, high + 0.02]]) parts.box({ min: [-half, y0, outer[0]], max: [half, y1, outer[1]], bevel: 0.015 })
    // posts divide each side into fields with two pressed ridges
    for (let k = 0; k <= 7; k++) {
      const x = -half + 0.06 + (k * (half * 2 - 0.12)) / 7
      parts.box({ min: [x - 0.065, low, outer[0]], max: [x + 0.065, high, outer[1]], bevel: 0.015 })
      if (k === 7) continue
      for (const y of [low + 0.68, low + 1.32]) {
        const ridge = [side * (wide - 0.01), side * (wide + 0.045)].sort((a, b) => a - b)
        parts.box({ min: [x + 0.18, y - 0.1, ridge[0]], max: [x + (half * 2 - 0.12) / 7 - 0.18, y + 0.1, ridge[1]], bevel: 0.03 })
      }
    }
    parts.box({ min: [side * half - 0.04, low, -wide], max: [side * half + 0.04, high, wide], bevel: 0.01 })
    for (const y of [low + 0.4, low + 1.05, high - 0.1]) parts.box({ min: [side * (half + 0.06) - 0.05, y - 0.06, -wide - 0.08], max: [side * (half + 0.06) + 0.05, y + 0.06, wide + 0.08], bevel: 0.015 })
    addEndLadder({ parts, at: new Vector3(side * (half - 0.35), 0, side * (wide + 0.14)), along: new Vector3(1, 0, 0), low: 1.3, high })
  }
  addLoad({ parts, paint: design % 2 ? 'crushedStone' : 'coal', seed: design + 5 })
  addWagonNumber({ parts, glyphs, number: ['60318457', '52970364', '63481205'][design % 3], x: 2.7, y: high - 0.33, z: wide, height: 0.22 })
  return { painted: parts.build(), glass: undefined }
}

/** Two heaps that slope to the walls */
function addLoad({ parts, paint, seed }: { parts: TramParts; paint: PaintName; seed: number }) {
  const random = createRandom(seed)
  const [columns, rows] = [64, 16]
  const rings = Array.from({ length: columns + 1 }, (_, i) => Array.from({ length: rows + 1 }, (_, k) => {
    const [u, w] = [(i / columns) * 2 - 1, (k / rows) * 2 - 1]
    const heap = (0.55 + 0.45 * Math.cos((Math.abs(u) - 0.5) * Math.PI * 2)) * (1 - w * w) * Math.min((1 - Math.abs(u)) * 8, 1)
    return new Vector3(u * (body.half - 0.04), body.high - 0.42 + heap * 0.62 + (random() - 0.5) * 0.09, w * (body.wide - 0.03))
  }))
  loftRings({ parts, rings, middle: new Vector3(0, -40, 0), isClosed: false, paintOf: () => paint })
}
