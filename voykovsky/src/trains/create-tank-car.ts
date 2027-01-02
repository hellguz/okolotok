import { Vector3 } from 'three/webgpu'
import type { GlyphSet } from '../signs/glyph-set'
import type { PaintName } from '../trams/tram-paints'
import { TramParts } from '../trams/tram-parts'
import { addEndLadder } from './add-end-ladder'
import { addFreightFrame } from './add-freight-frame'
import { addWagonNumber } from './add-wagon-number'
import { loftRings } from './loft-rings'

const length = 12.02
const barrel = { half: 5.15, radius: 1.5, middle: 2.78 }
const paints: PaintName[] = ['tankBlack', 'wagonGrey', 'tankOrange']

/** Four-axle tank car with a manhole, a walkway on top, ladders and the straps that hold the barrel */
export function createTankCar({ glyphs, design }: { glyphs: GlyphSet; design: number }) {
  const parts = new TramParts()
  addFreightFrame({ parts, length, bogie: 3.9 })
  const { half, radius, middle } = barrel
  const ends = [[0.44, 0], [0.42, 0.35], [0.36, 0.62], [0.24, 0.84], [0.1, 0.96], [0, 1]]
  const rows = [...ends.map(([out, size]) => [-half - out, size]), [-2.6, 1], [0, 1], [2.6, 1], ...[...ends].reverse().map(([out, size]) => [half + out, size])]
  const rings = rows.map(([x, size]) => Array.from({ length: 40 }, (_, k) => new Vector3(x, middle + Math.sin((k / 40) * Math.PI * 2) * radius * size, Math.cos((k / 40) * Math.PI * 2) * radius * size)))
  loftRings({ parts, rings, middle: new Vector3(0, middle, 0), paintOf: () => paints[design % paints.length] })
  parts.use({ paint: 'under' })
  for (const x of [-3.9, 3.9]) {
    parts.box({ min: [x - 0.35, 1.2, -1.25], max: [x + 0.35, 1.6, 1.25] })
    addStrap({ parts, x })
  }
  addTop({ parts, paint: paints[design % paints.length] })
  parts.use({ paint: 'iron' })
  for (const side of [-1, 1]) addEndLadder({ parts, at: new Vector3(side * 0.55, 0, side * 1.56), along: new Vector3(1, 0, 0), low: 1.1, high: 4.35 })
  addWagonNumber({ parts, glyphs, number: ['73185402', '57203916', '50814673'][design % 3], x: 3.2, y: 2.9, z: radius, height: 0.24 })
  return { painted: parts.build(), glass: undefined }
}

function addStrap({ parts, x }: { parts: TramParts; x: number }) {
  const path = Array.from({ length: 21 }, (_, k) => {
    const angle = Math.PI * (-0.1 + (k / 20) * 1.2)
    return new Vector3(x, barrel.middle + Math.sin(angle) * (barrel.radius + 0.006), Math.cos(angle) * (barrel.radius + 0.006))
  })
  parts.tube({ path, radius: 0.014, tall: 0.05, sides: 4 })
}

function addTop({ parts, paint }: { parts: TramParts; paint: PaintName }) {
  const top = barrel.middle + barrel.radius
  parts.use({ paint })
  parts.tube({ path: [new Vector3(0, top - 0.1, 0), new Vector3(0, top + 0.18, 0)], radius: 0.36, sides: 24 })
  parts.tube({ path: [new Vector3(0, top + 0.16, 0), new Vector3(0, top + 0.21, 0)], radius: 0.4, sides: 24, hasEnds: true })
  parts.use({ paint: 'iron' })
  for (let k = 0; k < 8; k++) {
    const angle = (k / 8) * Math.PI * 2
    parts.box({ min: [Math.cos(angle) * 0.4 - 0.025, top + 0.1, Math.sin(angle) * 0.4 - 0.025], max: [Math.cos(angle) * 0.4 + 0.025, top + 0.24, Math.sin(angle) * 0.4 + 0.025] })
  }
  for (const x of [-0.75, 0.75]) parts.tube({ path: [new Vector3(x, top - 0.05, 0), new Vector3(x, top + 0.2, 0)], radius: 0.07, sides: 10, hasEnds: true })
  // grating with a rail on each side of the manhole
  for (const side of [-1, 1]) {
    const [near, far] = [side * 0.5, side * 0.95].sort((a, b) => a - b)
    parts.use({ paint: 'roof' })
    parts.box({ min: [-1.1, top - 0.02, near], max: [1.1, top + 0.02, far] })
    parts.use({ paint: 'iron' })
    for (const x of [-1.05, 0, 1.05]) parts.tube({ path: [new Vector3(x, top - 0.4, side * 0.92), new Vector3(x, top + 0.42, side * 0.92)], radius: 0.013, sides: 5 })
    parts.tube({ path: [new Vector3(-1.05, top + 0.42, side * 0.92), new Vector3(1.05, top + 0.42, side * 0.92)], radius: 0.015, sides: 5 })
  }
}
