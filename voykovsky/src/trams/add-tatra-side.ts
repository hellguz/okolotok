import { Vector3 } from 'three/webgpu'
import { addPaneWall } from './add-pane-wall'
import { addShellLedge } from './add-shell-ledge'
import { addShellStrip } from './add-shell-strip'
import { addTramLetters } from './add-tram-letters'
import { addTramSkirt } from './add-tram-skirt'
import { findBone } from './find-bone'
import type { TatraLivery } from './tatra-liveries'
import { sideDisplayDepth, tatraShape } from './tatra-shape'
import type { TatraShell } from './tatra-shell'
import type { TramKit } from './tram-kit'
import type { PaintName } from './tram-paints'

interface Options { kit: TramKit; shell: TatraShell; side: number; livery: TatraLivery; number: string }

const { heights, doors, windows, noseStart, bogie, cut } = tatraShape
/** Lower edge of the pattern under the windows */
const waveLow = 1.44
const postWidth = 0.09
const round = 0.085
/** Bar across a window under its vent */
const ventBar = 2.16

/** One straight side of the T3 with its windows; the right one has the door openings, whose leaves are added elsewhere */
export function addTatraSide(options: Options) {
  const { kit: { parts, glass, bones, isNear }, shell, side, livery } = options
  const bone = findBone({ bones, name: 'body' })
  parts.use({ bone })
  glass.use({ bone })
  const openings = side > 0 ? doors : []
  for (const wall of listWalls(openings)) addWall({ ...options, wall })
  parts.use({ paint: livery.pillar })
  addShellStrip({ parts, shell, side, low: heights.doorTop, high: heights.gutter, from: -noseStart, to: noseStart, step: 0.5 })
  if (!isNear) return
  parts.use({ paint: livery.pillar })
  addShellLedge({ parts, shell, side, from: -noseStart, to: noseStart, low: 2.592, high: 2.612, depth: 0.018, count: 1 })
  if (side > 0) addSideDisplay(options)
  else addVent({ parts, shell, side })
  addNumber(options)
}

/** Pieces of wall between the doors */
function listWalls(openings: { from: number; to: number }[]) {
  const edges = [-noseStart, ...openings.flatMap(({ from, to }) => [from, to]).sort((a, b) => a - b), noseStart]
  return Array.from({ length: edges.length / 2 }, (_, i) => ({ from: edges[i * 2], to: edges[i * 2 + 1] }))
}

function addWall({ kit, shell, side, livery, wall }: Options & { wall: { from: number; to: number } }) {
  const { parts, isNear } = kit
  addTramSkirt({ kit, shell, side, wall, low: heights.skirt, high: heights.band, paint: livery.skirt, arches: [bogie, -bogie], cut: { ...cut, top: heights.arch } })
  // the posts beside the doors have a paint of their own
  const [first, last] = [wall.from > -noseStart ? wall.from + postWidth : wall.from, wall.to < noseStart ? wall.to - postWidth : wall.to]
  const pieces: { from: number; to: number; low: number; high: number; paint: PaintName }[] = first < last
    ? [{ from: wall.from, to: first, low: heights.band, high: heights.sill, paint: livery.post }, { from: first, to: last, low: heights.band, high: waveLow, paint: livery.band }, { from: first, to: last, low: waveLow, high: heights.sill, paint: livery.wave }, { from: last, to: wall.to, low: heights.band, high: heights.sill, paint: livery.post }]
    : [{ ...wall, low: heights.band, high: heights.sill, paint: livery.post }]
  for (const { paint, ...piece } of pieces.filter(({ from, to }) => to - from > 0.001)) {
    parts.use({ paint })
    addShellStrip({ parts, shell, side, step: 0.45, ...piece })
  }
  if (isNear) {
    parts.use({ paint: 'wallYellow' })
    addShellStrip({ parts, shell, side, step: 0.8, ...wall, low: tatraShape.floor, high: heights.sill, offset: -0.045, isInward: true })
  }
  const holes = (side > 0 ? windows.right : windows.left).filter(([from, to]) => from > wall.from && to < wall.to).sort((a, b) => a[0] - b[0])
  if (holes.length === 0) {
    parts.use({ paint: livery.pillar })
    addShellStrip({ parts, shell, side, step: 0.45, ...wall, low: heights.sill, high: heights.doorTop })
    return
  }
  holes.forEach(([from, to], i) => {
    const cell = { from: i === 0 ? wall.from : (holes[i - 1][1] + from) / 2, to: i === holes.length - 1 ? wall.to : (to + holes[i + 1][0]) / 2, low: heights.sill, high: heights.doorTop }
    addPaneWall({ kit, shell, side, cell, hole: { from, to, low: heights.glass, high: heights.glassTop }, radius: round, paint: livery.pillar, inner: 'wallYellow' })
    if (!isNear) return
    parts.use({ paint: 'seal' })
    addShellLedge({ parts, shell, side, from: from + 0.015, to: to - 0.015, low: ventBar, high: ventBar + 0.03, depth: 0.008, count: 1 })
  })
}

/** Board behind the first window after the front door */
function addSideDisplay({ kit, shell }: Options) {
  const [from, to] = windows.right[0]
  const z = shell.place({ side: 1, along: from, y: 2.3 }).position.z - sideDisplayDepth
  kit.parts.use({ paint: 'displayBoard' })
  kit.parts.box({ min: [from + 0.06, 2.2, z - 0.05], max: [to - 0.06, 2.44, z] })
}

/** Two columns of slots low on the left side */
function addVent({ parts, shell, side }: { parts: TramKit['parts']; shell: TatraShell; side: number }) {
  parts.use({ paint: 'gap' })
  for (const from of [-3.02, -2.78]) for (let i = 0; i < 9; i++) addShellStrip({ parts, shell, side, step: 1, from, to: from + 0.2, low: 0.98 + i * 0.04, high: 0.998 + i * 0.04, offset: 0.003 })
}

function addNumber({ kit, shell, side, number }: Options) {
  const [x, y] = side > 0 ? [2.9, 1.17] : [3.3, 1.17]
  const { position } = shell.place({ side, along: x, y, offset: 0.004 })
  kit.parts.use({ paint: 'tatraNumber' })
  addTramLetters({ kit, text: number, font: 'sans', middle: position, right: new Vector3(side, 0, 0), height: 0.12 })
}
