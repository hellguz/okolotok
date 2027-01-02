import { Vector3 } from 'three/webgpu'
import type { TramParts } from '../trams/tram-parts'

const rail = 0.762
const wheelRadius = 0.475

/** Two axles in a frame; springs stand in the middle of a freight bogie and beside the axles of a passenger one */
export function addRailBogie({ parts, x, wheelbase, isFreight }: { parts: TramParts; x: number; wheelbase: number; isFreight: boolean }) {
  const half = wheelbase / 2
  for (const way of [-1, 1]) addAxle({ parts, x: x + way * half })
  for (const side of [-1, 1]) {
    addSideFrame({ parts, x, half, side, isFreight })
    addSprings({ parts, x, half, side, isFreight })
  }
  parts.use({ paint: 'under' })
  parts.box({ min: [x - 0.22, 0.45, -1.05], max: [x + 0.22, 0.78, 1.05], bevel: 0.03 })
  parts.tube({ path: [new Vector3(x, 0.7, 0), new Vector3(x, 1, 0)], radius: 0.3, sides: 12 })
}

function addAxle({ parts, x }: { parts: TramParts; x: number }) {
  parts.use({ paint: 'iron' })
  parts.tube({ path: [new Vector3(x, wheelRadius, -1.05), new Vector3(x, wheelRadius, 1.05)], radius: 0.085, sides: 10 })
  for (const side of [-1, 1]) {
    const [flange, inner, outer] = [rail - 0.035, rail - 0.005, rail + 0.09].map((z) => new Vector3(x, wheelRadius, side * z))
    parts.use({ paint: 'iron' })
    parts.tube({ path: [flange, inner], radius: wheelRadius + 0.028, sides: 32, hasEnds: true })
    parts.tube({ path: [outer, outer.clone().add(new Vector3(0, 0, side * 0.003))], radius: wheelRadius - 0.06, sides: 28, hasEnds: true })
    parts.tube({ path: [outer, outer.clone().add(new Vector3(0, 0, side * 0.04))], radius: 0.14, sides: 14, hasEnds: true })
    parts.use({ paint: 'tread' })
    parts.tube({ path: [inner, outer], radius: wheelRadius, sides: 32, hasEnds: true })
    // box with the bearing at the end of the axle
    parts.use({ paint: 'under' })
    parts.box({ min: [x - 0.17, wheelRadius - 0.16, side * 1.04 - 0.11], max: [x + 0.17, wheelRadius + 0.17, side * 1.04 + 0.11], bevel: 0.03 })
    parts.use({ paint: 'iron' })
    parts.tube({ path: [new Vector3(x, wheelRadius, side * 1.14), new Vector3(x, wheelRadius, side * 1.19)], radius: 0.115, sides: 12, hasEnds: true })
  }
}

/** Cast frame that dips between the axles, or the straight one of a passenger car */
function addSideFrame({ parts, x, half, side, isFreight }: { parts: TramParts; x: number; half: number; side: number; isFreight: boolean }) {
  const [z0, z1] = [side * 0.98, side * 1.12].sort((a, b) => a - b)
  parts.use({ paint: 'under' })
  if (!isFreight) return parts.box({ min: [x - half - 0.35, 0.68, z0], max: [x + half + 0.35, 0.86, z1], bevel: 0.03 })
  const top = [[-half - 0.28, 0.72], [-half + 0.2, 0.74], [-0.42, 0.84], [0.42, 0.84], [half - 0.2, 0.74], [half + 0.28, 0.72]]
  const base = [[-half - 0.28, 0.6], [-half + 0.2, 0.6], [-0.36, 0.22], [0.36, 0.22], [half - 0.2, 0.6], [half + 0.28, 0.6]]
  for (let i = 1; i < top.length; i++) {
    const [a, b, c, d] = [base[i - 1], base[i], top[i], top[i - 1]]
    // the opening around the springs shows them
    const isOpen = i === 3
    const strips = isOpen ? [[a, b, [b[0], 0.32], [a[0], 0.32]], [[a[0], 0.72], [b[0], 0.72], c, d]] : [[a, b, c, d]]
    for (const strip of strips) addPlate({ parts, x, strip, z0, z1 })
  }
}

function addPlate({ parts, x, strip, z0, z1 }: { parts: TramParts; x: number; strip: number[][]; z0: number; z1: number }) {
  for (const z of [z0, z1]) {
    const [a, b, c, d] = strip.map(([u, y]) => new Vector3(x + u, y, z))
    parts.flat({ corners: [a, b, c, d], normal: new Vector3(0, 0, z === z0 ? -1 : 1) })
  }
  for (const [k, j, up] of [[0, 1, -1], [3, 2, 1]]) {
    const [p, q] = [strip[k], strip[j]]
    const normal = new Vector3(-(q[1] - p[1]), q[0] - p[0], 0).normalize().multiplyScalar(up)
    parts.flat({ corners: [new Vector3(x + p[0], p[1], z0), new Vector3(x + q[0], q[1], z0), new Vector3(x + q[0], q[1], z1), new Vector3(x + p[0], p[1], z1)], normal })
  }
}

function addSprings({ parts, x, half, side, isFreight }: { parts: TramParts; x: number; half: number; side: number; isFreight: boolean }) {
  parts.use({ paint: 'iron' })
  const spots = isFreight ? [-0.22, 0, 0.22] : [-half - 0.24, -half + 0.24, half - 0.24, half + 0.24]
  const [low, high] = isFreight ? [0.32, 0.72] : [0.4, 0.7]
  for (const spot of spots) {
    const turns = 5
    const path = Array.from({ length: turns * 2 + 1 }, (_, i) => new Vector3(x + spot + (i % 2 ? 0.012 : -0.012), low + ((high - low) * i) / (turns * 2), side * 1.05))
    parts.tube({ path, radius: 0.085, sides: 10 })
  }
  if (isFreight) return
  parts.use({ paint: 'rubber' })
  parts.tube({ path: [new Vector3(x, 0.72, side * 1.02), new Vector3(x, 1.02, side * 1.02)], radius: 0.24, sides: 16 })
}
