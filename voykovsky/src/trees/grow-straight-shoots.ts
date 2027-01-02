import { Vector3 } from 'three/webgpu'
import type { Branch } from './grow-bare-tree'
import type { Habit } from './tree-species'

/** Wood thinner than this bears side shoots, one per gap at the usual number of shoots, metres */
const shootBearing = 0.012
const shootGap = 0.24
const golden = 2.39996

/** The last fine wood of a close tree, simple version: short side shoots all along the thin branches */
export function growStraightShoots({ branches, habit: { shoots, hang, lift } }: { branches: Branch[]; habit: Habit }) {
  return branches.flatMap(({ points, radii, order }, b) => {
    if (order === 0) return []
    const first = Math.max(radii.findIndex((radius) => radius < shootBearing), 0)
    const length = points.slice(first).reduce((sum, point, i) => sum + point.distanceTo(points[Math.max(first + i - 1, first)]), 0)
    const count = Math.round((length / shootGap) * (shoots / 3))
    return Array.from({ length: count }, (_, i): Branch => {
      const key = b * 7 + i
      const at = first + ((i + noise(key) * 0.8) / count) * (points.length - 1 - first)
      const k = Math.min(Math.floor(at), points.length - 2)
      const start = points[k].clone().lerp(points[k + 1], at - k)
      const run = points[k + 1].clone().sub(points[k]).normalize()
      const angle = key * golden
      const side = new Vector3(Math.cos(angle), Math.sin(angle * 1.7) * 0.8, Math.sin(angle)).cross(run).normalize()
      const heading = run.clone().multiplyScalar(0.75).add(side.multiplyScalar(0.8)).normalize()
      const reach = 0.2 + noise(key + 0.5) * 0.46
      const middle = start.clone().addScaledVector(heading, reach * 0.5)
      heading.addScaledVector(run, 0.5)
      heading.y += lift * 0.8 - hang * 0.9
      const thick = Math.min(radii[k], 0.0018)
      return { points: [start, middle, middle.clone().addScaledVector(heading.normalize(), reach * 0.5)], radii: [thick, thick * 0.85, thick * 0.6], order: 9, weight: 0 }
    })
  })
}

function noise(key: number) {
  return (key * 0.754877) % 1
}
