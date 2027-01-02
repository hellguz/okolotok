import { Vector3 } from 'three/webgpu'
import { addShellLedge } from './add-shell-ledge'
import { addShellStrip, type Border, type ShellStrip } from './add-shell-strip'
import { addSoftBox } from './add-soft-box'
import { addTramLetters } from './add-tram-letters'
import { Curve } from './curve'
import { findBone } from './find-bone'
import type { TatraLivery } from './tatra-liveries'
import { tatraShape } from './tatra-shape'
import type { TatraShell } from './tatra-shell'
import type { TramKit } from './tram-kit'
import type { PaintName } from './tram-paints'

type Painted = ShellStrip & { paint: PaintName | 'glass'; inside?: PaintName }
interface Options { kit: TramKit; shell: TatraShell; end: 1 | -1; livery: TatraLivery; number: string }

const { noseStart, heights } = tatraShape
const front = noseStart + 1
const frame = 0.017
/** Rear edge of the glass with its round corners, the bar between corner pane and windscreen, and the edge of the skirt beside the coupling */
const back = shifted([[1.595, 0.34], [1.61, 0.26], [1.65, 0.2], [1.74, 0.155], [1.9, 0.135], [2.25, 0.135], [2.36, 0.155], [2.42, 0.19], [2.46, 0.25], [2.475, 0.32]])
/** Rows close together where the glass has its round corners */
const glassRows = [1.595, 1.6, 1.61, 1.625, 1.65, 1.69, 1.74, 1.82, 1.95, 2.1, 2.22, 2.3, 2.36, 2.4, 2.43, 2.45, 2.465, 2.475]
const seam = shifted([[1.58, 0.575], [2.49, 0.54]])
const apron = shifted([[0.3, 0.46], [0.42, 0.5], [0.78, 0.56]])

/** Round front or rear of the T3 below its roof: bumper, lamps, windscreen of three panes, display, mirrors and wipers */
export function addTatraEnd(options: Options) {
  const { kit, shell, end, livery } = options
  const { parts, glass, bones, isNear } = kit
  const bone = findBone({ bones, name: 'body' })
  const step = isNear ? 0.08 : 0.3
  parts.use({ bone })
  glass.use({ bone })
  for (const side of [1, -1]) for (const { paint, inside, ...strip } of listStrips({ livery, isNear, inside: end > 0 ? 'cabYellow' : 'wallYellow' })) {
    const target = paint === 'glass' ? glass : parts
    if (paint !== 'glass') parts.use({ paint })
    addShellStrip({ parts: target, shell, side, step, ...strip })
    if (!inside || !isNear) continue
    parts.use({ paint: inside })
    addShellStrip({ parts, shell, side, step: step * 2, ...strip, offset: -0.05, isInward: true })
  }
  addBumper(options)
  addLamps(options)
  if (end > 0) addFrontDisplay(options)
  else addRearDisplay(options)
  if (!isNear) return
  parts.use({ paint: 'seal' })
  for (const side of [1, -1]) addShellLedge({ parts, shell, side, from: noseStart + 0.345, to: front, low: 1.578, high: 1.596, depth: 0.02, count: 10 })
  parts.use({ paint: livery.frontTop })
  for (const side of [1, -1]) addShellLedge({ parts, shell, side, from: noseStart, to: front, low: 2.592, high: 2.612, depth: 0.018, count: 16 })
  addNumber(options)
  if (end < 0) return
  addMirrors(options)
  addWipers(options)
}

function listStrips({ livery, isNear, inside }: { livery: TatraLivery; isNear: boolean; inside: PaintName }): Painted[] {
  const [low, high] = [glassRows[0], glassRows[glassRows.length - 1]]
  const pane = { low, high, ...(isNear && { heights: glassRows }) }
  return [
    { low: heights.skirt, high: heights.band, from: noseStart, to: at(apron), paint: livery.skirt, inside: 'under' },
    { low: heights.band, high: heights.bumper, from: noseStart, to: front, paint: livery.front },
    { low: heights.bumper, high: heights.bandEnd, from: noseStart, to: front, paint: livery.front },
    { low: heights.bandEnd, high: low, from: noseStart, to: front, paint: livery.frontTop, inside },
    { ...pane, from: noseStart, to: at(back), paint: livery.pillar, inside },
    { ...pane, from: at(back), to: at(back, frame), paint: 'seal' },
    { ...pane, from: at(back, frame), to: at(seam, -0.012), paint: 'glass' },
    { low, high, from: at(seam, -0.012), to: at(seam, 0.012), paint: 'steel', inside },
    { low, high, from: at(seam, 0.012), to: front, paint: 'glass' },
    { low: high, high: heights.gutter, from: noseStart, to: front, paint: livery.frontTop, inside },
  ]
}

function shifted(knots: [number, number][]) {
  return new Curve(knots.map(([y, along]) => [y, noseStart + along]))
}

function at(curve: Curve, shift = 0): Border {
  return { curve, shift }
}

/** Bumper round the end, and the dark opening under it with coupling and cross bar */
function addBumper({ kit: { parts, isNear }, shell, end, livery }: Options) {
  parts.use({ paint: livery.bumper })
  for (const side of [1, -1]) addShellLedge({ parts, shell, side, from: noseStart + 0.1, to: front, low: heights.band, high: heights.bumper, depth: 0.065, count: isNear ? 14 : 4 })
  parts.use({ paint: 'under' })
  addBlock({ parts, end, from: 6.05, to: 6.42, y: [0.36, 0.8], z: [-0.95, 0.95] })
  if (!isNear) return
  addBlock({ parts, end, from: 6.42, to: 6.8, y: [0.72, 0.79], z: [-0.75, 0.75] })
  parts.use({ paint: 'grille' })
  addBlock({ parts, end, from: 6.66, to: 6.72, y: [0.44, 0.5], z: [-0.72, 0.72] })
  parts.use({ paint: 'steel' })
  addBlock({ parts, end, from: 6.4, to: 6.88, y: [0.56, 0.62], z: [-0.035, 0.035] })
  parts.use({ paint: 'step' })
  addBlock({ parts, end, from: 6.96, to: 7, y: [0.75, 0.86], z: [-0.02, 0.02] })
  addBlock({ parts, end, from: 6.96, to: 7, y: [0.8, 0.82], z: [-0.08, 0.08] })
}

function addBlock({ parts, end, from, to, y, z }: { parts: TramKit['parts']; end: number; from: number; to: number; y: [number, number]; z: [number, number] }) {
  const [near, away] = [end * from, end * to].sort((a, b) => a - b)
  parts.box({ min: [near, y[0], z[0]], max: [away, y[1], z[1]] })
}

/** Round lamps in rings at the front, blocks of three at the rear, amber ones beside the corners */
function addLamps({ kit: { parts, isNear }, shell, end }: Options) {
  const sides = isNear ? 22 : 8
  for (const side of [1, -1]) {
    const turn = side < 0 ? 'amberLeft' : 'amberRight'
    if (end > 0) {
      const { position, normal } = shell.place({ side, along: shell.findAcross({ z: 0.64, y: 1.04 }), y: 1.04 })
      const ahead = normal.clone().add(new Vector3(end * 1.5, 0, 0)).normalize()
      const spot = (reach: number) => position.clone().addScaledVector(ahead, reach)
      parts.use({ paint: 'steel' })
      parts.tube({ path: [spot(-0.05), spot(0.035)], radius: 0.122, sides, hasEnds: true })
      parts.use({ paint: 'headLamp' })
      parts.tube({ path: [spot(0.03), spot(0.042)], radius: 0.1, sides, hasEnds: true })
      parts.use({ paint: turn })
      const mark = shell.place({ side, along: noseStart + 0.2, y: 1.16 }).position
      parts.box({ min: [mark.x - 0.045, 1.135, mark.z - 0.025], max: [mark.x + 0.045, 1.185, mark.z + 0.025] })
      continue
    }
    const { position } = shell.place({ side, along: shell.findAcross({ z: 0.52, y: 1.1 }), y: 1.1 })
    parts.use({ paint: 'lampHousing' })
    parts.box({ min: [position.x - 0.03, 0.97, position.z - 0.06], max: [position.x + 0.05, 1.23, position.z + 0.06] })
    for (const [paint, y] of [[turn, 1.185], ['tailLamp', 1.1], ['redReflector', 1.015]] as const) {
      parts.use({ paint })
      parts.box({ min: [position.x - 0.04, y - 0.035, position.z - 0.048], max: [position.x - 0.02, y + 0.035, position.z + 0.048] })
    }
  }
}

/** Black box with round corners on the brow */
function addFrontDisplay({ kit: { parts, isNear } }: Options) {
  parts.use({ paint: 'displayBoard' })
  addSoftBox({ parts, middle: new Vector3(6.53, 2.75, 0), size: { depth: 0.34, height: 0.27, width: 0.6 }, radius: 0.07, bevel: 0.015, steps: isNear ? 5 : 1 })
}

/** Board low behind the rear window, right of its middle, and the grey box under it */
function addRearDisplay({ kit: { parts, isNear } }: Options) {
  parts.use({ paint: 'displayBoard' })
  parts.box({ min: [-6.74, 1.62, 0.1], max: [-6.68, 1.88, 0.62] })
  if (!isNear) return
  parts.use({ paint: 'grille' })
  parts.box({ min: [-6.99, 1.33, -0.09], max: [-6.88, 1.45, 0.09], bevel: 0.015 })
}

function addNumber({ kit, shell, end, number }: Options) {
  const y = end > 0 ? 1.2 : 1.1
  kit.parts.use({ paint: 'tatraNumber' })
  addTramLetters({ kit, text: number, font: 'sans', middle: new Vector3(0, y, 0), right: new Vector3(0, 0, -end), height: 0.17, onto: (point) => shell.place({ side: point.z < 0 ? -1 : 1, along: shell.findAcross({ z: Math.abs(point.z), y: point.y }), y: point.y, offset: 0.004 }) })
}

/** Round black mirrors on thin arms that reach out from the edge of the roof and bend down */
function addMirrors({ kit: { parts } }: Options) {
  for (const side of [1, -1]) {
    parts.use({ paint: 'bumper' })
    const arm = [[6.12, 2.68, 1.1], [6.24, 2.78, 1.22], [6.36, 2.8, 1.36], [6.4, 2.76, 1.43], [6.41, 2.66, 1.45], [6.41, 1.86, 1.45]].map(([x, y, z]) => new Vector3(x, y, side * z))
    parts.tube({ path: arm, radius: 0.014, sides: 8, hasEnds: true })
    addSoftBox({ parts, middle: new Vector3(6.42, 2.08, side * 1.44), size: { depth: 0.09, height: 0.42, width: 0.21 }, radius: 0.06, bevel: 0.03 })
    parts.use({ paint: 'steel' })
    addSoftBox({ parts, middle: new Vector3(6.372, 2.08, side * 1.44), size: { depth: 0.008, height: 0.36, width: 0.16 }, radius: 0.04, bevel: 0.003 })
  }
}

/** Two wipers from below the middle and the paper behind the glass, whose texts come from add-tatra-sign.ts */
function addWipers({ kit: { parts }, shell }: Options) {
  parts.use({ paint: 'rubber' })
  for (const [foot, tip] of [[0.1, 0.42], [-0.32, 0.1]]) {
    const arm = [[foot, 1.54], [foot + (tip - foot) * 0.55, 1.8], [tip, 2.08]].map(([z, y]) => onGlass({ shell, z, y, offset: 0.03 }))
    parts.tube({ path: arm, radius: 0.008, sides: 5, hasEnds: true })
    const blade = [[tip - 0.16, 1.78], [tip, 2.08], [tip + 0.12, 2.32]].map(([z, y]) => onGlass({ shell, z, y, offset: 0.013 }))
    parts.tube({ path: blade, radius: 0.01, sides: 5, hasEnds: true })
  }
  parts.use({ paint: 'paper' })
  parts.box({ min: [6.7, 1.63, 0.05], max: [6.71, 1.8, 0.75] })
}

function onGlass({ shell, z, y, offset }: { shell: TatraShell; z: number; y: number; offset: number }) {
  return shell.place({ side: z < 0 ? -1 : 1, along: shell.findAcross({ z: Math.abs(z), y }), y, offset }).position
}
