import { Vector3 } from 'three/webgpu'
import { addShellStrip } from './add-shell-strip'
import { addTramLetters } from './add-tram-letters'
import { addTramSkirt } from './add-tram-skirt'
import { findBone } from './find-bone'
import type { TramKit } from './tram-kit'
import type { PaintName } from './tram-paints'
import { nameLeaf } from './vityaz-bones'
import { sideDisplay, vityazShape } from './vityaz-shape'
import type { VityazShell } from './vityaz-shell'

interface Range { from: number; to: number }
interface Options { kit: TramKit; shell: VityazShell; side: number; body: Range & { bone: string }; arch: number; hasDoors: boolean; end: number; number: string }

const { heights, floor, doors } = vityazShape
const paneGap = 0.07
const usualPane = 1.45
const wallDepth = -0.07
/** The skirt rises above the wheels: half length below and above, height */
const archShape = { low: 1.4, high: 1.15, top: 0.5 }

/** One straight side of a body: skirt, panels, windows, pattern and the edge of the roof, with door leaves on their own bones */
export function addVityazSide(options: Options) {
  const { kit: { parts, glass, bones, isNear }, body, hasDoors } = options
  const bone = findBone({ bones, name: body.bone })
  parts.use({ bone })
  glass.use({ bone })
  const openings = hasDoors ? doors.map(({ at, half }) => ({ from: at - half, to: at + half })) : []
  for (const wall of between({ body, openings })) addWall({ ...options, wall })
  const strips: [number, number, PaintName][] = [[heights.glassTop, heights.bandLow, 'seal'], [heights.bandLow, heights.bandTop, 'ornament'], [heights.bandTop, heights.lip - 0.022, 'white'], [heights.lip - 0.022, heights.lip, 'greenLine']]
  for (const [low, high, paint] of strips) addStrip({ ...options, low, high, ...cut(body), paint })
  addInner({ ...options, low: heights.glassTop, high: heights.ceiling + 0.02, ...cut(body), paint: 'ceiling' })
  addRoofEdge(options)
  if (!hasDoors) return
  for (const opening of openings) addFrame({ ...options, opening })
  if (isNear) addSideText(options)
  doors.forEach((_, door) => addLeaves({ ...options, door }))
}

function cut({ from, to }: Range) {
  return { from, to }
}

/** The walls between the doors */
function between({ body, openings }: { body: Range; openings: Range[] }) {
  const sorted = [...openings].sort((a, b) => a.from - b.from)
  const starts = [body.from, ...sorted.map(({ to }) => to)]
  const ends = [...sorted.map(({ from }) => from), body.to]
  return starts.map((from, i) => ({ from, to: ends[i] })).filter(({ from, to }) => to - from > 0.02)
}

function addStrip({ kit: { parts, isNear }, shell, side, low, high, from, to, paint }: Options & Range & { low: number; high: number; paint: PaintName }) {
  parts.use({ paint })
  addShellStrip({ parts, shell, side, low, high, from, to, step: isNear ? 0.12 : 0.4 })
}

function addInner({ kit: { parts }, shell, side, low, high, from, to, paint }: Options & Range & { low: number; high: number; paint: PaintName }) {
  parts.use({ paint })
  addShellStrip({ parts, shell, side, low, high, from, to, step: 0.5, offset: wallDepth, isInward: true })
}

function addWall(options: Options & { wall: Range }) {
  const { kit: { parts, glass, isNear }, shell, side, wall, arch } = options
  addTramSkirt({ kit: options.kit, shell, side, wall, low: heights.skirt, high: heights.blue, paint: 'blue', arches: [arch], cut: archShape })
  const joints = isNear ? findJoints(wall) : []
  const panels = between({ body: wall, openings: joints.map((x) => ({ from: x - 0.004, to: x + 0.004 })) })
  for (const panel of panels) addStrip({ ...options, low: heights.blue, high: heights.sill, ...panel, paint: 'white' })
  for (const x of joints) addStrip({ ...options, low: heights.blue, high: heights.sill, from: x - 0.004, to: x + 0.004, paint: 'gap' })
  addStrip({ ...options, low: heights.sill, high: heights.glass, ...wall, paint: 'seal' })
  addInner({ ...options, low: floor, high: heights.glass, ...wall, paint: 'wallInside' })
  if (isNear) for (const x of joints) {
    // small lamps and reflectors along the side
    const { position, normal } = shell.place({ side, along: x + 0.2, y: 0.93 })
    parts.use({ paint: 'marker' })
    parts.tube({ path: [position, position.clone().addScaledVector(normal, 0.01)], radius: 0.024, sides: 10, hasEnds: true })
  }
  const count = Math.max(Math.round((wall.to - wall.from) / usualPane), 1)
  const width = (wall.to - wall.from) / count
  for (let i = 0; i < count; i++) {
    const [from, to] = [wall.from + i * width, wall.from + (i + 1) * width]
    const [left, right] = [from + paneGap / 2, to - paneGap / 2]
    for (const bar of [{ from, to: left }, { from: right, to }]) {
      addStrip({ ...options, low: heights.glass, high: heights.glassTop, ...bar, paint: 'seal' })
      addInner({ ...options, low: heights.glass, high: heights.glassTop, ...bar, paint: 'partition' })
    }
    addShellStrip({ parts: glass, shell, side, low: heights.glass, high: heights.glassTop, from: left, to: right, step: 0.6 })
    // every other window has a flap at the top
    if (!isNear || width < 1 || i % 2 === 1 || Math.abs((from + to) / 2 - arch) < 0.2) continue
    parts.use({ paint: 'seal' })
    addShellStrip({ parts, shell, side, low: 2.02, high: 2.05, from: left, to: right, step: 0.1, offset: 0.002 })
  }
}

function findJoints({ from, to }: Range) {
  const count = Math.floor((to - from) / 1.4)
  return Array.from({ length: Math.max(count - 1, 0) }, (_, i) => from + ((to - from) * (i + 1)) / count)
}

/** Inner side of the fairing that hides the boxes on the roof */
function addRoofEdge({ kit: { parts }, shell, side, body }: Options) {
  const [a, b] = [body.from, body.to].map((along) => shell.place({ side, along, y: heights.lip }).position)
  const inwards = new Vector3(0, 0, -side)
  const [c, d] = [a, b].map((point) => point.clone().addScaledVector(inwards, 0.05))
  parts.use({ paint: 'white' })
  parts.flat({ corners: [a, b, d, c], normal: new Vector3(0, 1, 0) })
  parts.flat({ corners: [c, d, d.clone().setY(heights.roof), c.clone().setY(heights.roof)], normal: inwards })
}

/** Sill, sides and top of a door opening */
function addFrame({ kit: { parts }, shell, side, opening: { from, to } }: Options & { opening: Range }) {
  const outer = Math.abs(shell.place({ side, along: from, y: floor }).position.z)
  const range = [side * (outer - 0.14), side * (outer + 0.005)].sort((a, b) => a - b)
  const [low, high] = [shell.place({ side, along: from, y: floor }).position.x, shell.place({ side, along: to, y: floor }).position.x].sort((a, b) => a - b)
  parts.use({ paint: 'rail' })
  parts.box({ min: [low, floor - 0.02, range[0]], max: [high, floor + 0.004, range[1]] })
  parts.use({ paint: 'under' })
  parts.box({ min: [low, heights.skirt, range[0]], max: [high, floor - 0.02, range[1] - (side > 0 ? 0.02 : 0)] })
  parts.use({ paint: 'gap' })
  for (const x of [low, high]) parts.flat({ corners: [new Vector3(x, floor, range[0]), new Vector3(x, floor, range[1]), new Vector3(x, heights.doorTop, range[1]), new Vector3(x, heights.doorTop, range[0])], normal: new Vector3(x === low ? 1 : -1, 0, 0) })
}

/** Glass leaves in black frames with a green light along the edge that opens */
function addLeaves({ kit, shell, side, end, door }: Options & { door: number }) {
  const { parts, glass, bones, isNear } = kit
  const { at, half, leaves } = doors[door]
  const width = (half * 2) / leaves
  for (let k = 0; k < leaves; k++) {
    const bone = findBone({ bones, name: nameLeaf({ end, door, leaf: end > 0 ? k : leaves - 1 - k }) })
    parts.use({ bone })
    glass.use({ bone })
    const [from, to] = [at - half + k * width + 0.006, at - half + (k + 1) * width - 0.006]
    const frame = 0.055
    const [low, high] = [floor + 0.02, heights.glassTop]
    const opensAt = leaves === 1 ? 1 : 1 - k
    const bars = [
      { low, high, from, to: from + frame }, { low, high, from: to - frame, to },
      { low, high: low + 0.12, from: from + frame, to: to - frame }, { low: high - 0.07, high, from: from + frame, to: to - frame },
    ]
    for (const bar of bars) {
      parts.use({ paint: 'mask' })
      addShellStrip({ parts, shell, side, step: isNear ? 0.3 : 1, ...bar })
      parts.use({ paint: 'partition' })
      addShellStrip({ parts, shell, side, step: isNear ? 0.3 : 1, ...bar, offset: -0.04, isInward: true })
    }
    addShellStrip({ parts: glass, shell, side, step: 0.5, low: low + 0.12, high: high - 0.07, from: from + frame, to: to - frame, offset: -0.004 })
    if (!isNear) continue
    parts.use({ paint: 'greenLine' })
    const edge = opensAt ? to - 0.02 : from + 0.006
    addShellStrip({ parts, shell, side, step: 0.4, low: low + 0.03, high: high - 0.03, from: edge, to: edge + 0.014, offset: 0.003 })
    parts.use({ paint: 'steel' })
    const handle = opensAt ? to - 0.09 : from + 0.09
    parts.tube({ path: [0.95, 1.7].map((y) => shell.place({ side, along: handle, y, offset: -0.075 }).position), radius: 0.012, sides: 6 })
  }
}

/** Number of the tram on the white panel, and the display in the window beside the first door */
function addSideText({ kit, shell, side, end, body, number }: Options) {
  const { parts, bones } = kit
  const right = new Vector3(side, 0, 0)
  parts.use({ paint: 'number', bone: findBone({ bones, name: body.bone }) })
  addTramLetters({ kit, text: number, font: 'sans', middle: shell.place({ side, along: 10.1, y: 1.03, offset: 0.002 }).position, right, height: 0.12 })
  if (end < 0) return
  const middle = shell.place({ side, ...sideDisplay }).position
  parts.use({ paint: 'displayBoard' })
  parts.box({ min: [middle.x - 0.52, 2.16, middle.z - 0.05], max: [middle.x + 0.52, 2.4, middle.z - 0.004] })
}
