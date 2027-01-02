import { Color, Vector3 } from 'three/webgpu'
import type { Area, GasPipe, Point2 } from '../area'
import { groundHeight } from '../ground-height'
import type { StreetParts } from './street-parts'

const yellow = new Color('#c99a1f')
const post = new Color('#8b8a80')
const [usual, overGate, gateHalf, radius, bay] = [2.2, 4.6, 2.7, 0.045, 4]

/** Yellow gas pipes that Russian villages lead on posts along the fences and in frames over the gates */
export function addGasPipes({ area, parts }: { area: Area; parts: StreetParts }) {
  for (const pipe of area.street.gasPipes ?? []) addPipe({ area, parts, pipe })
}

function addPipe({ area, parts, pipe: { points, height = usual, gates = [] } }: { area: Area; parts: StreetParts; pipe: GasPipe }) {
  const path: Vector3[] = []
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const steps = gates.map((gate) => project({ gate, a, b, length })).filter((at) => at !== undefined).sort((p, q) => p - q)
    const places = [{ at: 0, lift: height }, ...steps.flatMap((at) => [{ at: at - gateHalf, lift: height }, { at: at - gateHalf, lift: overGate }, { at: at + gateHalf, lift: overGate }, { at: at + gateHalf, lift: height }]), { at: length, lift: height }]
    for (const { at, lift } of places) path.push(raise({ area, a, b, share: at / length, lift }))
    const spots = Array.from({ length: Math.max(Math.round(length / bay), 1) }, (_, k) => (k * length) / Math.max(Math.round(length / bay), 1)).filter((at) => steps.every((gate) => Math.abs(at - gate) > gateHalf + 0.5))
    for (const at of [...spots, ...steps.flatMap((gate) => [gate - gateHalf, gate + gateHalf])]) addPost({ area, parts, a, b, share: at / length, height: steps.some((gate) => Math.abs(Math.abs(at - gate) - gateHalf) < 0.01) ? overGate : height })
  }
  for (let i = 1; i < path.length; i++) {
    if (path[i].distanceTo(path[i - 1]) < 0.02) continue
    parts.at({ material: 'metal', x: path[i].x, z: path[i].z }).tube({ path: [path[i - 1], path[i]], radii: [radius, radius], sides: 8, colour: yellow })
    // welded bends are a little thicker
    const joint = path[i]
    parts.at({ material: 'metal', x: joint.x, z: joint.z }).tube({ path: [-0.052, -0.03, 0.03, 0.052].map((step) => joint.clone().setY(joint.y + step)), radii: [0.005, 0.052, 0.052, 0.005], sides: 8, colour: yellow })
  }
}

/** Metres along the line where a gate stands, if it lies at this line */
function project({ gate: [x, z], a, b, length }: { gate: Point2; a: Point2; b: Point2; length: number }) {
  const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
  const [dx, dz] = [x - a[0], z - a[1]]
  const at = dx * ux + dz * uz
  return at > gateHalf + 0.3 && at < length - gateHalf - 0.3 && Math.abs(dz * ux - dx * uz) < 2.5 ? at : undefined
}

function raise({ area, a, b, share, lift }: { area: Area; a: Point2; b: Point2; share: number; lift: number }) {
  const [x, z] = [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share]
  return new Vector3(x, groundHeight({ area, x, z }) + lift, z)
}

function addPost({ area, parts, a, b, share, height }: { area: Area; parts: StreetParts; a: Point2; b: Point2; share: number; height: number }) {
  const [foot, top] = [-0.3, height - radius].map((lift) => raise({ area, a, b, share, lift }))
  parts.at({ material: 'metal', x: foot.x, z: foot.z }).tube({ path: [foot, top], radii: [0.036, 0.036], sides: 6, colour: post })
}
