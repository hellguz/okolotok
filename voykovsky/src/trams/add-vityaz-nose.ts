import { Vector3 } from 'three/webgpu'
import { addShellLedge } from './add-shell-ledge'
import { addShellStrip, type Border, type ShellStrip } from './add-shell-strip'
import { addSoftBox } from './add-soft-box'
import { Curve } from './curve'
import { findBone } from './find-bone'
import type { TramKit } from './tram-kit'
import type { PaintName } from './tram-paints'
import { displayAt, vityazShape } from './vityaz-shape'
import type { VityazShell } from './vityaz-shell'

type Painted = ShellStrip & { paint: PaintName | 'glass'; inner?: PaintName }

const { noseStart, heights } = vityazShape
/** Side of the cab begins behind the door */
const start = noseStart - 0.1
const front = noseStart + 1
/** Borders between the colours, height to place along the shell, from the photo of 2023: top of the blue, lower edge of the dark cab window, back and front of the white pillar, joint between side glass and windscreen */
const wedge = shifted([[0.2, 0.64], [0.4, 0.44], [0.6, 0.22], [0.8, -0.1]])
const sill = shifted([[0.96, 0.45], [1.08, 0.2], [1.2, -0.1]])
const back = shifted([[0.96, 0.45], [1.4, 0.385], [1.8, 0.31], [2.2, 0.23], [2.5, 0.16], [2.75, 0.07], [2.93, -0.1]])
const line = shifted([[0.2, 0.86], [0.42, 0.78], [0.6, 0.67], [0.74, 0.585], [1.05, 0.56], [1.2, 0.505], [1.5, 0.435], [2, 0.33], [2.45, 0.245], [2.62, 0.235], [2.8, 0.29], [2.98, 0.4], [3.06, 0.41], [3.2, 0.27], [3.3, 0.1], [3.38, -0.1]])
const seam = shifted([[1.25, 0.665], [2.78, 0.525]])
const lineWidth = 0.013

const strips: Painted[] = [
  { low: 0.13, high: 0.2, from: start, to: front, paint: 'under' },
  { low: 0.2, high: 0.8, from: start, to: at(wedge), paint: 'blue' },
  { low: 0.2, high: 0.8, from: at(wedge), to: at(line), paint: 'white' },
  { low: 0.8, high: 0.96, from: start, to: at(line), paint: 'white' },
  { low: 0.96, high: 1.2, from: start, to: at(sill), paint: 'white' },
  { low: 0.96, high: 1.2, from: at(sill), to: at(back), paint: 'mask', inner: 'cabInside' },
  { low: 1.2, high: 1.45, from: start, to: at(back), paint: 'mask', inner: 'cabInside' },
  { low: 1.45, high: 2.45, from: start, to: noseStart, paint: 'mask', inner: 'cabInside' },
  { low: 1.45, high: 2.45, from: noseStart, to: noseStart + 0.115, paint: 'glass' },
  { low: 1.45, high: 2.45, from: noseStart + 0.115, to: noseStart + 0.13, paint: 'seal', inner: 'cabInside' },
  { low: 1.45, high: 2.45, from: noseStart + 0.13, to: at(back, -0.015), paint: 'glass' },
  { low: 1.45, high: 2.45, from: at(back, -0.015), to: at(back), paint: 'seal', inner: 'cabInside' },
  { low: 2.45, high: 2.93, from: start, to: at(back), paint: 'mask', inner: 'cabInside' },
  { low: 0.96, high: 2.93, from: at(back), to: at(line), paint: 'white', inner: 'cabInside' },
  { low: 2.93, high: heights.lip, from: start, to: at(line), paint: 'white' },
  { low: 1.08, high: heights.lip, from: at(line), to: at(line, lineWidth), paint: 'lightLine' },
  { low: 0.2, high: 0.64, from: at(line), to: front, paint: 'mask' },
  { low: 0.64, high: 1.08, from: at(line), to: at(line, 0.018), paint: 'mask' },
  { low: 0.64, high: 0.71, from: at(line, 0.018), to: at(line, 0.13), paint: 'lampHousing' },
  { low: 0.71, high: 1.02, from: at(line, 0.018), to: at(line, 0.034), paint: 'lampHousing' },
  { low: 0.71, high: 1.02, from: at(line, 0.034), to: at(line, 0.105), paint: 'headLamp' },
  { low: 0.71, high: 1.02, from: at(line, 0.105), to: at(line, 0.13), paint: 'lampHousing' },
  { low: 1.02, high: 1.08, from: at(line, 0.018), to: at(line, 0.13), paint: 'lampHousing' },
  { low: 0.64, high: 1.08, from: at(line, 0.13), to: front, paint: 'mask' },
  { low: 1.08, high: 1.25, from: at(line, lineWidth), to: front, paint: 'mask', inner: 'cabInside' },
  { low: 1.25, high: 2.78, from: at(line, lineWidth), to: at(line, 0.03), paint: 'seal', inner: 'cabInside' },
  { low: 1.25, high: 2.78, from: at(line, 0.03), to: at(seam, -0.012), paint: 'glass' },
  { low: 1.25, high: 2.78, from: at(seam, -0.012), to: at(seam, 0.012), paint: 'seal', inner: 'cabInside' },
  { low: 1.25, high: 2.78, from: at(seam, 0.012), to: front, paint: 'glass' },
  { low: 2.78, high: 2.8, from: at(line, lineWidth), to: front, paint: 'seal' },
  { low: 2.8, high: heights.lip, from: at(line, lineWidth), to: front, paint: 'mask' },
  { low: heights.lip, high: 3.44, from: start, to: front, paint: 'mask' },
]

/** Nose of the 71-931M with its lamps, wipers, mirrors and displays; the rear end has the same shape with red lamps and no mirrors */
export function addVityazNose({ kit, shell, end }: { kit: TramKit; shell: VityazShell; end: 1 | -1 }) {
  const { parts, glass, bones, isNear } = kit
  const bone = findBone({ bones, name: end > 0 ? 'front' : 'rear' })
  const step = isNear ? 0.075 : 0.25
  parts.use({ bone })
  glass.use({ bone })
  for (const side of [1, -1]) for (const { paint, inner, ...strip } of strips) {
    if (paint === 'glass') {
      addShellStrip({ parts: glass, shell, side, step, ...strip })
      continue
    }
    parts.use({ paint: end < 0 ? toRear(paint) : paint })
    addShellStrip({ parts, shell, side, step, ...strip })
    if (!inner || !isNear) continue
    parts.use({ paint: inner })
    addShellStrip({ parts, shell, side, step: step * 2, ...strip, offset: -0.05, isInward: true })
  }
  addLid({ kit, shell, end })
  addDisplay({ kit, end })
  addRoundLamps({ kit, shell, end })
  if (!isNear) return
  if (end > 0) addMirrors({ kit, shell })
  addWipers({ kit, shell })
  parts.use({ paint: 'seal' })
  for (const side of [1, -1]) addShellLedge({ parts, shell, side, from: noseStart + 0.53, to: front, low: 1.235, high: 1.25, depth: 0.022, count: 10 })
}

function shifted(knots: [number, number][]) {
  return new Curve(knots.map(([y, along]) => [y, noseStart + along]))
}

function at(curve: Curve, shift = 0): Border {
  return { curve, shift }
}

function toRear(paint: PaintName): PaintName {
  if (paint === 'headLamp') return 'tailLamp'
  return paint === 'lightLine' ? 'white' : paint
}

/** Top of the black cap and the step down to the roof behind it */
function addLid({ kit: { parts, isNear }, shell, end }: { kit: TramKit; shell: VityazShell; end: number }) {
  const count = isNear ? 14 : 5
  const up = new Vector3(0, 1, 0)
  const rows = Array.from({ length: count + 1 }, (_, i) => {
    const along = start + ((front - start) * i) / count
    return [1, -1].map((side) => ({ position: shell.place({ side, along, y: 3.44 }).position, normal: up }))
  })
  parts.use({ paint: 'mask' })
  for (let i = 1; i <= count; i++) parts.quad([rows[i - 1][0], rows[i][0], rows[i][1], rows[i - 1][1]])
  const [right, left] = rows[0].map(({ position }) => position)
  parts.flat({ corners: [right, left, new Vector3(left.x, heights.roof, left.z), new Vector3(right.x, heights.roof, right.z)], normal: new Vector3(-end, 0, 0) })
}

/** Board behind the top of the windscreen for the texts of add-vityaz-sign.ts */
function addDisplay({ kit: { parts }, end }: { kit: TramKit; end: number }) {
  const x = end * displayAt
  parts.use({ paint: 'displayBoard' })
  parts.box({ min: [Math.min(x, x - end * 0.1), 2.2, -0.68], max: [Math.max(x, x - end * 0.1), 2.76, 0.68] })
}

/** Two round lamps on the mask, two small ones above the windscreen */
function addRoundLamps({ kit: { parts, isNear }, shell, end }: { kit: TramKit; shell: VityazShell; end: number }) {
  const sides = isNear ? 20 : 8
  for (const side of [1, -1]) for (const { z, y, radius } of [{ z: 0.52, y: 0.92, radius: 0.085 }, { z: 0.78, y: 2.88, radius: 0.028 }]) {
    const { position, normal } = shell.place({ side, along: shell.findAcross({ z, y }), y })
    if (radius > 0.05) {
      parts.use({ paint: 'lampHousing' })
      parts.tube({ path: [position.clone().addScaledVector(normal, -0.03), position.clone().addScaledVector(normal, 0.008)], radius: radius + 0.02, sides, hasEnds: true })
    }
    parts.use({ paint: end > 0 ? 'headLamp' : 'tailLamp' })
    parts.tube({ path: [position.clone().addScaledVector(normal, -0.02), position.clone().addScaledVector(normal, 0.013)], radius, sides, hasEnds: true })
  }
}

/** Dark mirrors with round housings on broad flat arms that sweep out of the upper corners and down */
function addMirrors({ kit: { parts }, shell }: { kit: TramKit; shell: VityazShell }) {
  for (const side of [1, -1]) {
    const root = shell.place({ side, along: noseStart + 0.4, y: 2.82, offset: -0.05 }).position
    const way = [[13.2, 2.86, 1.3], [13.33, 2.84, 1.44], [13.38, 2.76, 1.55], [13.4, 2.6, 1.62], [13.4, 2.42, 1.63]].map(([x, y, z]) => new Vector3(x, y, side * z))
    parts.use({ paint: 'mask' })
    parts.tube({ path: [root, ...way.slice(0, 3)], radius: 0.09, tall: 0.045, sides: 14 })
    parts.tube({ path: way.slice(2), radius: 0.045, tall: 0.09, sides: 14, hasEnds: true })
    addSoftBox({ parts, middle: new Vector3(13.4, 2.26, side * 1.52), size: { depth: 0.2, height: 0.68, width: 0.32 }, radius: 0.12, bevel: 0.07, steps: 6 })
    parts.use({ paint: 'steel' })
    addSoftBox({ parts, middle: new Vector3(13.3, 2.26, side * 1.52), size: { depth: 0.012, height: 0.52, width: 0.2 }, radius: 0.07, bevel: 0.004, steps: 4 })
  }
}

function addWipers({ kit: { parts }, shell }: { kit: TramKit; shell: VityazShell }) {
  parts.use({ paint: 'rubber' })
  for (const side of [1, -1]) {
    const arm = [[0.12, 1.2], [0.4, 1.5], [0.7, 1.85]].map(([z, y]) => shell.place({ side, along: shell.findAcross({ z, y }), y, offset: 0.03 }).position)
    parts.tube({ path: arm, radius: 0.009, sides: 5, hasEnds: true })
    const blade = [[0.68, 1.4], [0.7, 1.85], [0.7, 2.25]].map(([z, y]) => shell.place({ side, along: shell.findAcross({ z, y }), y, offset: 0.014 }).position)
    parts.tube({ path: blade, radius: 0.011, sides: 5, hasEnds: true })
  }
}
