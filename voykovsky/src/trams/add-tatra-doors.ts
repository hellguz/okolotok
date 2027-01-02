import { Vector3 } from 'three/webgpu'
import { addPaneWall } from './add-pane-wall'
import { findBone } from './find-bone'
import { nameFold } from './tatra-bones'
import type { TatraLivery } from './tatra-liveries'
import { tatraShape } from './tatra-shape'
import type { TatraShell } from './tatra-shell'
import type { TramKit } from './tram-kit'

const { doors, heights, floor } = tatraShape
/** The leaves stand a little behind the side */
const depth = -0.03
const seam = 0.007
const panes = [{ low: 0.56, high: 1.46 }, { low: 1.56, high: 2.44 }]
const split = 1.51

/** The three doors of the right side: four narrow leaves each on bones of their own, and the steps behind them */
export function addTatraDoors({ kit, shell, livery }: { kit: TramKit; shell: TatraShell; livery: TatraLivery }) {
  for (const [door, { from, to }] of doors.entries()) {
    const width = (to - from) / 4
    addSteps({ kit, from, to })
    for (const way of [1, -1]) for (const isInner of [false, true]) {
      const bone = findBone({ bones: kit.bones, name: nameFold({ door, way, isInner }) })
      kit.parts.use({ bone })
      kit.glass.use({ bone })
      const order = isInner ? 1 : 0
      const left = way > 0 ? from + order * width : to - (order + 1) * width
      addLeaf({ kit, shell, livery, from: left + seam, to: left + width - seam, isInner, way })
    }
  }
}

function addLeaf({ kit, shell, livery, from, to, isInner, way }: { kit: TramKit; shell: TatraShell; livery: TatraLivery; from: number; to: number; isInner: boolean; way: number }) {
  const { parts, isNear } = kit
  const margin = Math.min((to - from) * 0.2, 0.062)
  for (const [i, { low, high }] of panes.entries()) {
    const cell = i === 0 ? { from, to, low: heights.doorLow + 0.02, high: split } : { from, to, low: split, high: heights.doorTop - 0.005 }
    addPaneWall({ kit, shell, side: 1, cell, hole: { from: from + margin, to: to - margin, low, high }, radius: 0.07, paint: livery.door, inner: 'doorInside', offset: depth, depth: 0.03 })
  }
  if (!isNear) return
  const meeting = way > 0 ? to : from
  if (isInner) {
    // rubber lips where the two halves meet
    parts.use({ paint: 'rubber' })
    const z = shell.place({ side: 1, along: meeting, y: 1.4, offset: depth }).position.z
    parts.box({ min: [meeting - 0.014, heights.doorLow + 0.02, z - 0.03], max: [meeting + 0.014, heights.doorTop - 0.01, z + 0.006] })
  }
  parts.use({ paint: 'railRed' })
  const x = (from + to) / 2
  const z = shell.place({ side: 1, along: x, y: 1.5, offset: depth }).position.z - 0.075
  if (!isInner) parts.tube({ path: [[1.05, 0.035], [1.1, 0], [1.75, 0], [1.8, 0.035]].map(([y, out]) => new Vector3(x, y, z + out)), radius: 0.013, sides: 5 })
}

/** Well with two steps, dark red edges and the black frame of the opening */
function addSteps({ kit: { parts, bones, isNear }, from, to }: { kit: TramKit; from: number; to: number }) {
  parts.use({ bone: findBone({ bones, name: 'body' }), paint: 'step' })
  parts.box({ min: [from, 0.32, 0.72], max: [to, 0.385, 1.215] })
  parts.box({ min: [from, 0.385, 0.72], max: [to, 0.64, 0.95] })
  parts.use({ paint: 'tatraRed' })
  parts.box({ min: [from, heights.skirt, 1.205], max: [to, heights.doorLow, 1.238] })
  if (!isNear) return
  parts.use({ paint: 'seatBow' })
  parts.flat({ corners: [new Vector3(from, 0.64, 0.72), new Vector3(to, 0.64, 0.72), new Vector3(to, floor, 0.72), new Vector3(from, floor, 0.72)], normal: new Vector3(0, 0, 1) })
  parts.use({ paint: 'gap' })
  for (const x of [from, to]) parts.box({ min: [x - 0.012, heights.doorLow, 1.1], max: [x + 0.012, heights.doorTop, 1.212] })
  parts.box({ min: [from, heights.doorTop - 0.01, 1.1], max: [to, heights.doorTop + 0.005, 1.2] })
}
