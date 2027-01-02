import { Vector3 } from 'three/webgpu'
import { scatter } from '../scatter'
import type { Mark, Stain } from '../traces'
import { markTints } from './mark-tints'
import { spotSeed } from './spot-seed'

/** Marks for a line of dirt that was placed by hand: runs below an edge, damp above a foot, soot beside an upright line */
export function placeStain({ a, b, up = 0.02, down = 0.02, side, strength, damp = 0, ends = 0, right }: Stain): Mark[] {
  const seed = spotSeed(a)
  if (Math.hypot(b.x - a.x, b.z - a.z) < 0.05) {
    if (!right) throw new Error('An upright line of dirt needs the direction of its wall')
    const [low, high] = [Math.min(a.y, b.y) - down, Math.max(a.y, b.y) + up]
    const [from, to] = [-side, side].map((at) => a.clone().addScaledVector(right, at).setY(high))
    return [{ a: from, b: to, height: high - low, kind: 'cloud', chance: scatter(seed, 1), tint: markTints.soot, strength: strength * 0.8 }]
  }
  if (up > 0.1 && damp) return [{ a: lift({ point: a, by: up * 1.5 }), b: lift({ point: b, by: up * 1.5 }), height: up * 1.5, kind: 'tide', chance: scatter(seed, 1), tint: markTints.damp, strength: Math.min(strength * 1.5, 0.9), path: 0.9 }]
  // dirt that gathers on something below, like snow on a pipe, hangs from nothing
  if (up > down) return [{ a: lift({ point: a, by: up }), b: lift({ point: b, by: up }), height: up, kind: 'splashes', chance: scatter(seed, 1), tint: markTints.soot, strength }]
  const edge: Mark = { a, b, height: down, kind: 'fringe', chance: scatter(seed, 1), tint: markTints.run, strength: Math.min(strength * 1.4, 0.95), path: Math.max(damp, 0.5), isCut: true }
  if (!ends) return [edge]
  const along = new Vector3().subVectors(b, a).setY(0).normalize()
  return [edge, ...[a, b].filter((_, i) => scatter(seed, 5 + i) < 0.6).map((point, i): Mark => ({ a: point.clone().addScaledVector(along, -0.2), b: point.clone().addScaledVector(along, 0.2), height: down * (1.2 + scatter(seed, 8 + i)), kind: 'cluster', chance: scatter(seed, 10 + i), tint: markTints.run, strength: Math.min(strength * 1.3, 0.9), path: 0.6 }))]
}

function lift({ point, by }: { point: Vector3; by: number }) {
  return point.clone().setY(point.y + by)
}
