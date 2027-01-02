import { Color, Vector3 } from 'three/webgpu'
import type { MeshBuilder } from '../../geometry/mesh-builder'
import type { FacadeJob } from '../facade-job'
import { scatter } from '../scatter'
import type { PipeDetail } from './wall-detail'

const sides = 12
const bendSteps = 5
/** Distance between the rings of a dented piece, and the number of blows it got */
const [dentStep, blowCount] = [0.035, 5]
/** Height and thickness of the bead that closes a piece of sheet metal */
const [beadHeight, beadOut] = [0.022, 1.045]

/** Gas pipe, drainpipe or vent along any path */
export function addPipe({ job: { face, layers, traces, soiling }, item }: { job: FacadeJob; item: PipeDetail }) {
  const builder = layers[item.layer ?? 'metal']
  const colour = new Color(item.colour)
  const spots = item.path.map(([u, y, d]) => face.point(u, y, d))
  const path = item.bend ? roundCorners({ spots, radius: item.bend }) : spots
  const { radius, dent, collars, brackets, cap } = item
  const wasFine = builder.isFine
  builder.isFine ||= radius < 0.0375
  const rings = createRings({ path, radius })
  if (radius > 0.05) for (let i = 1; i < spots.length; i++) if (Math.abs(spots[i].y - spots[i - 1].y) > 1) traces.addStain({ a: spots[i - 1], b: spots[i], side: radius + 0.3, strength: 0.45 * soiling, right: face.right })
  // sheet metal elbows keep a sharp edge, bent steel is smooth
  if (item.bend) builder.grid({ points: rings, colour, isClosed: true })
  else for (let i = 1; i < rings.length; i++) addSheetPieces({ builder, rings: [rings[i - 1], rings[i]], spacing: collars ?? Infinity, dent, colour, seed: i })
  if (cap) addDisc({ builder, centre: path[path.length - 1], radius: cap, colour })
  builder.isFine = true
  if (brackets) for (let i = 1; i < spots.length; i++) {
    const length = spots[i].distanceTo(spots[i - 1])
    for (let k = brackets / 2; k < length; k += brackets) {
      const spot = spots[i - 1].clone().lerp(spots[i], k / length)
      const depth = spot.clone().sub(face.origin).dot(face.out)
      builder.tube({ path: [spot.clone().addScaledVector(face.out, -depth), spot.clone().addScaledVector(face.out, radius)], radii: [0.012, 0.012], sides: 4, colour })
    }
  }
  builder.isFine = wasFine
}

/** Every ring is the one before pushed along the pipe onto the plane that halves the corner, so nothing twists */
function createRings({ path, radius }: { path: Vector3[]; radius: number }) {
  const steps = path.slice(1).map((spot, i) => spot.clone().sub(path[i]).normalize())
  const first = Math.abs(steps[0].y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)
  const across = first.cross(steps[0]).normalize()
  const up = new Vector3().crossVectors(steps[0], across)
  const rings = [Array.from({ length: sides }, (_, k) => path[0].clone().addScaledVector(across, Math.cos((k / sides) * Math.PI * 2) * radius).addScaledVector(up, Math.sin((k / sides) * Math.PI * 2) * radius))]
  for (let i = 1; i < path.length; i++) {
    const along = steps[i - 1]
    const plane = along.clone().add(steps[i] ?? along).normalize()
    rings.push(rings[i - 1].map((p) => p.clone().addScaledVector(along, path[i].clone().sub(p).dot(plane) / along.dot(plane))))
  }
  return rings
}

function roundCorners({ spots, radius }: { spots: Vector3[]; radius: number }) {
  return spots.flatMap((spot, i) => {
    if (i === 0 || i === spots.length - 1) return [spot]
    const [before, after] = [spots[i - 1], spots[i + 1]]
    const reach = Math.min(radius, before.distanceTo(spot) * 0.49, after.distanceTo(spot) * 0.49)
    const a = spot.clone().lerp(before, reach / before.distanceTo(spot))
    const b = spot.clone().lerp(after, reach / after.distanceTo(spot))
    return Array.from({ length: bendSteps + 1 }, (_, k) => {
      const t = k / bendSteps
      return a.clone().lerp(spot, t).lerp(spot.clone().lerp(b, t), t)
    })
  })
}

/** Straight run made of pieces pushed into each other, each closed by a bead and as dull as its own age */
function addSheetPieces({ builder, rings: [a, b], spacing, dent, colour, seed }: { builder: MeshBuilder; rings: Vector3[][]; spacing: number; dent?: number[]; colour: Color; seed: number }) {
  const length = a[0].distanceTo(b[0])
  const count = Math.max(Math.round(length / spacing), 1)
  for (let i = 0; i < count; i++) {
    const [from, to] = [i, i + 1].map((k) => a.map((p, side) => p.clone().lerp(b[side], k / count)))
    const tone = Number.isFinite(spacing) ? colour.clone().multiplyScalar(0.86 + 0.24 * scatter(seed, i + 2)) : colour
    if (dent && Math.min(from[0].y, to[0].y) < dent[1] && Math.max(from[0].y, to[0].y) > dent[0]) addCrumple({ builder, rings: [from, to], dent, colour: tone })
    else builder.grid({ points: [from, to], colour: tone, isClosed: true })
    if (!Number.isFinite(spacing)) continue
    const wasSmall = builder.isSmall
    builder.isSmall = true
    const share = beadHeight / from[0].distanceTo(to[0])
    const bead = [0, 0.3, 0.7, 1].map((t, k) => widen({ ring: from.map((p, side) => p.clone().lerp(to[side], t * share)), factor: k % 3 ? beadOut : 1.002 }))
    builder.grid({ points: bead, colour: tone, isClosed: true })
    builder.isSmall = wasSmall
  }
}

function widen({ ring, factor }: { ring: Vector3[]; factor: number }) {
  const middle = findMiddle(ring)
  return ring.map((p) => middle.clone().lerp(p, factor))
}

/** Blows leave flat places in the round sheet, deepest in their middle, and folds where they meet */
function addCrumple({ builder, rings: [a, b], dent: [low, high, depth], colour }: { builder: MeshBuilder; rings: Vector3[][]; dent: number[]; colour: Color }) {
  const count = Math.max(Math.round(a[0].distanceTo(b[0]) / dentStep), 1)
  const blows = Array.from({ length: blowCount }, (_, k) => ({ y: low + (high - low) * ((k + 0.2 + 0.6 * scatter(k, 7)) / blowCount), side: (k * 0.37 + 0.2 * scatter(k, 9)) % 1, reach: 0.1 + 0.14 * scatter(k, 11), deep: depth * (0.5 + 0.5 * scatter(k, 13)), slope: (scatter(k, 15) - 0.5) * 0.16 }))
  const rows = Array.from({ length: count + 1 }, (_, i) => {
    const ring = a.map((p, k) => p.clone().lerp(b[k], i / count))
    if (i === 0 || i === count) return ring
    const middle = findMiddle(ring)
    const radius = ring[0].distanceTo(middle)
    return ring.map((p, k) => p.lerp(middle, Math.min(blows.reduce((most, blow) => Math.max(most, pushIn({ blow, y: p.y, turn: k / sides, radius })), 0), 0.6)))
  })
  builder.grid({ points: rows, colour, isClosed: true })
}

/** Share of the radius by which a blow moves the sheet at one place towards the middle */
function pushIn({ blow: { y: height, side, reach, deep, slope }, y, turn, radius }: { blow: { y: number; side: number; reach: number; deep: number; slope: number }; y: number; turn: number; radius: number }) {
  const facing = Math.cos((turn - side) * Math.PI * 2)
  if (facing <= 0) return 0
  const fromMiddle = Math.abs(y - height - slope * Math.sin((turn - side) * Math.PI * 2) * (radius / 0.1)) / reach
  const flat = 1 - deep * Math.max(1 - fromMiddle, 0)
  return Math.max(1 - flat / facing, 0)
}

function findMiddle(ring: Vector3[]) {
  return ring.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(ring.length)
}

function addDisc({ builder, centre, radius, colour }: { builder: MeshBuilder; centre: Vector3; radius: number; colour: Color }) {
  const low = centre.clone().add(new Vector3(0, 0.06, 0))
  const high = low.clone().add(new Vector3(0, 0.05, 0))
  builder.tube({ path: [low, low, high, high], radii: [0.01, radius, radius * 0.9, 0.01], sides, colour })
  builder.tube({ path: [centre, low], radii: [radius * 0.5, radius * 0.5], sides: 6, colour })
}
