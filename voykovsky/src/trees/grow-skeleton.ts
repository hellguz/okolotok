import { MathUtils, Vector3 } from 'three/webgpu'
import { createRandom } from '../geometry/create-random'
import type { Leaf, Limb } from './mesh-tree'
import { pickTrunkRadius } from './pick-trunk-radius'
import type { TreeSpecies } from './tree-species'

type Random = () => number

interface Growth { species: TreeSpecies; height: number; random: Random; limbs: Limb[]; leaves: Leaf[] }

interface Branch { start: Vector3; direction: Vector3; length: number; radius: number }

const golden = 2.39996
const up = new Vector3(0, 1, 0)
/** Street trees are pruned up to this height, metres, but keep at least the upper part of their crown */
const clearance = 3.3
const mostBare = 0.42
const trunkSteps = 20
/** Above 1 puts more trunk rings near the ground */
const ringBias = 2.1
/** Kinks of a trunk against its radius, for leafy trees and conifers, and the most in metres */
const crook = { leafy: 0.5, conifer: 0.18, most: 0.14 }
/** Extra thickness of the lowest metre or two, above the root flare, and unevenness further up, 0-1 of the radius */
const buttSwell = 0.14
const lumps = 0.035

/** Branches and leaf clusters of one tree; the same seed always grows the same tree, so nothing needs to be kept to find its branches again, for example for snow */
export function growSkeleton({ species, height, seed }: { species: TreeSpecies; height: number; seed: number }) {
  const random = createRandom(seed)
  // the thickness of the trunk takes the first number of the seed
  random()
  const grown = { ...scaleToAge(species, height), trunkRadius: pickTrunkRadius({ species, height, seed }) }
  const limbs: Limb[] = []
  const leaves: Leaf[] = []
  for (let stem = 0; stem < species.stems; stem++) growStem({ species: grown, height, random, limbs, leaves, stem })
  fitCrown({ species: grown, height, limbs, leaves })
  return { species: grown, limbs, leaves }
}

/** Young trees have thinner trunks and fewer, shorter branches */
function scaleToAge(species: TreeSpecies, height: number): TreeSpecies {
  const age = height / species.height
  const isConifer = species.leafShape === 'needle'
  const isPruned = species.stems === 1 && !isConifer
  return {
    ...species,
    crownBase: isPruned ? Math.max(species.crownBase, Math.min(clearance / height, mostBare)) : species.crownBase,
    trunkBend: species.trunkBend * age,
    branches: Math.round(species.branches * Math.pow(age, 0.4)),
    forks: Math.max(3, Math.round(species.forks * Math.pow(age, 0.35))),
    twigs: species.twigs && Math.max(2, Math.round(species.twigs * Math.pow(age, 0.45))),
    leavesPerTwig: Math.max(3, Math.round(species.leavesPerTwig * Math.pow(age, 0.3))),
    leafSize: species.leafSize * Math.pow(age, isConifer ? 0.45 : 0.15),
  }
}

/** Trunks lean and bend a little, and some split into steep leaders where the crown starts */
function growStem({ species, height, random, limbs, leaves, stem }: Growth & { stem: number }) {
  const { stems } = species
  const isConifer = species.leafShape === 'needle'
  const lean = stems > 1 ? 0.2 + random() * 0.3 : isConifer ? 0.01 + random() * 0.03 : 0.02 + random() * random() * 0.11
  const heading = (stem / stems) * Math.PI * 2 + random() * (stems > 1 ? 1 : Math.PI * 2)
  const top = height * (stem === 0 ? 1 : 0.75 + random() * 0.2)
  const phase = random() * 6
  const leaders = random() < species.split ? (random() < 0.35 ? 2 : 1) : 0
  const splitAt = species.crownBase * (0.72 + random() * 0.4)
  const splitHeading = random() * Math.PI * 2
  const swerve = leaders > 0 ? 0.12 + random() * 0.12 : 0
  const kink = Math.min(species.trunkRadius * (isConifer ? crook.conifer : crook.leafy), crook.most)
  const points: Vector3[] = []
  const radii: number[] = []
  for (let i = 0; i <= trunkSteps; i++) {
    // rings are closer together at the ground, where the roots flare out
    const t = Math.pow(i / trunkSteps, ringBias)
    const bend = species.trunkBend * t
    // a leaning tree grows back towards the light
    const out = lean * top * (stems > 1 ? t : t * (1.5 - 0.5 * t))
    const aside = -swerve * top * Math.max(t - splitAt, 0)
    const y = t * (top + 0.25) - 0.25
    const above = Math.max(y, 0)
    const sway = kink * (1 - Math.exp(-above / 0.6)) * (1 - t)
    const x = Math.cos(heading) * out + Math.cos(splitHeading) * aside + Math.sin(t * 5 + phase) * bend + Math.sin(y * 1.15 + phase * 3) * sway
    const z = Math.sin(heading) * out + Math.sin(splitHeading) * aside + Math.cos(t * 4 + phase * 2) * bend + Math.cos(y * 0.85 + phase * 5) * sway
    points.push(new Vector3(x, y, z))
    const flare = 1 + species.rootFlare * Math.exp(-above / (species.trunkRadius * 1.1)) + buttSwell * Math.exp(-above / (species.trunkRadius * 8))
    const uneven = 1 + lumps * Math.sin(y * 2.1 + phase * 4)
    radii.push(species.trunkRadius * Math.pow(1 - t, 0.8) * flare * uneven + 0.008)
  }
  limbs.push({ points, radii, order: 0 })
  const count = Math.max(3, Math.round((species.branches * (1 + leaders * 0.2)) / Math.sqrt(stems)))
  const share = 1.3 / (1.3 + leaders)
  const shape = { species, height, random, limbs, leaves, top }
  growLimbs({ ...shape, points, radii, from: species.crownBase, bias: ringBias, count: Math.ceil(count * share) })
  for (let k = 0; k < leaders; k++) {
    const along = Math.pow(splitAt * (1 + k * 0.12), 1 / ringBias)
    const start = sample(points, along)
    const radius = sampleRadius(radii, along) * (0.68 + random() * 0.17)
    const leader = grow({ random, start, direction: tilt(splitHeading + k * 2.1 + (random() - 0.5) * 0.6, 20 + random() * 14), length: (top - start.y) * (0.78 + random() * 0.16), lift: 0.35, wander: 0.16, steps: 10 })
    const taper = leader.map((_, i) => radius * Math.pow(1 - i / 10, 0.8) + 0.008)
    limbs.push({ points: leader, radii: taper, order: 0 })
    growLimbs({ ...shape, points: leader, radii: taper, from: 0.12, bias: 1, count: Math.ceil((count * (1 - share)) / leaders) })
  }
}

/** Limbs along a trunk or leader; one side of the crown grows stronger than the other */
function growLimbs({ species, height, random, limbs, leaves, points, radii, from, bias, count, top }: Growth & { points: Vector3[]; radii: number[]; from: number; bias: number; count: number; top: number }) {
  const uneven = species.leafShape === 'needle' ? 0.06 : 0.1 + random() * 0.2
  const strong = random() * Math.PI * 2
  // leafy trees branch more towards the top, or the tip would be a bare rod
  const crowding = species.leafShape === 'needle' ? 0.9 : 0.72
  for (let i = 0; i < count; i++) {
    const along = Math.pow(from + (0.98 - from) * Math.pow((i + random() * 0.7) / count, crowding), 1 / bias)
    const start = sample(points, along)
    const t = MathUtils.clamp((start.y / top - species.crownBase) / (1 - species.crownBase), 0, 1)
    const angle = MathUtils.lerp(species.branchAngles[0], species.branchAngles[1], t) + (random() - 0.5) * 24
    const heading = i * golden + (random() - 0.5) * 0.9
    // steep limbs near the top would shoot far above the crown
    const growth = (species.leafShape === 'needle' ? 1 : 1 - 0.45 * t * t) * (0.66 + random() * 0.4) * (1 + uneven * Math.cos(heading - strong))
    const length = (species.crownRadius * height * profile(species, t) * growth) / Math.max(Math.sin(angle * MathUtils.DEG2RAD), 0.55)
    const radius = Math.min(sampleRadius(radii, along) * species.branchThickness, 0.01 + length * species.limbGirth)
    growLimb({ species, height, random, limbs, leaves, start, direction: tilt(heading, angle), length, radius })
  }
}

function growLimb({ start, direction, length, radius, ...growth }: Growth & Branch) {
  const { species, random, limbs } = growth
  const points = grow({ random, start, direction, length, lift: species.branchLift, wander: species.branchWander, steps: 6 })
  limbs.push({ points, radii: points.map((_, i) => radius * (1 - i / 6.6)), order: 1 })
  // conifers keep needles deep inside the crown
  const isConifer = species.leafShape === 'needle'
  const inner = isConifer ? 0.08 : 0.25
  // short limbs near the tip of a spruce carry few needles, or the tip would be blunt
  const full = isConifer ? Math.min(1, length / (species.crownRadius * growth.height * 0.55)) : 1
  const forks = Math.ceil(species.forks * full)
  const leavesPerTwig = Math.ceil(species.leavesPerTwig * full)
  for (let k = 0; k < forks; k++) {
    const at = inner + ((1 - inner) * (k + random() * 0.6)) / forks
    const reach = length * species.forkLength * (1.2 - at * 0.65) * (0.7 + random() * 0.5)
    growFork({ ...growth, species: { ...species, leavesPerTwig }, start: sample(points, at), direction: fork({ points, at, random, turn: k, spread: 0.85 }), length: reach, radius: radius * (1 - at * 0.6) * 0.5 })
  }
  addLeaves({ species, random, leaves: growth.leaves, line: points.slice(isConifer ? 0 : 3), count: leavesPerTwig })
}

function growFork({ species, random, limbs, leaves, start, direction, length, radius }: Growth & Branch) {
  const points = grow({ random, start, direction, length, lift: -species.twigDroop * 0.4, wander: species.branchWander, steps: 4 })
  limbs.push({ points, radii: points.map((_, i) => radius * (1 - i / 4.6) + 0.002), order: 2 })
  for (let k = 0; k < species.twigs; k++) {
    const at = 0.2 + (0.8 * (k + random() * 0.6)) / species.twigs
    const reach = length * species.twigLength * (1.2 - at * 0.5) * (0.7 + random() * 0.6)
    const twig = grow({ random, start: sample(points, at), direction: fork({ points, at, random, turn: k, spread: 0.9 }), length: reach, lift: -species.twigDroop, wander: 0.3, steps: 2 })
    limbs.push({ points: twig, radii: twig.map((_, i) => radius * 0.4 * (1 - i / 2.4) + 0.0015), order: 3 })
    addLeaves({ species, random, leaves, line: twig, count: species.leavesPerTwig })
  }
  addLeaves({ species, random, leaves, line: points.slice(species.twigs ? 2 : 0), count: species.twigs ? 2 : species.leavesPerTwig })
}

/** Direction of a side shoot leaving a branch, on alternating sides */
function fork({ points, at, random, turn, spread }: { points: Vector3[]; at: number; random: Random; turn: number; spread: number }) {
  const heading = sample(points, Math.min(at + 0.1, 1)).sub(sample(points, Math.max(at - 0.1, 0))).normalize()
  const side = heading.clone().cross(up).normalize().applyAxisAngle(heading, (turn % 2 ? Math.PI : 0) + (random() - 0.5) * 2)
  return heading.multiplyScalar(0.8).addScaledVector(side, spread).normalize()
}

function grow({ random, start, direction, length, lift, wander, steps }: { random: Random; start: Vector3; direction: Vector3; length: number; lift: number; wander: number; steps: number }) {
  const points = [start.clone()]
  const heading = direction.clone()
  for (let i = 0; i < steps; i++) {
    heading.add(randomVector(random).multiplyScalar(wander))
    heading.y += lift / steps
    points.push(points[i].clone().addScaledVector(heading.normalize(), length / steps))
  }
  return points
}

function addLeaves({ species, random, leaves, line, count }: { species: TreeSpecies; random: Random; leaves: Leaf[]; line: Vector3[]; count: number }) {
  const along = line[line.length - 1].clone().sub(line[0]).normalize()
  for (let i = 0; i < count; i++) {
    const at = 0.15 + (0.85 * (i + random())) / count
    const position = sample(line, at).addScaledVector(randomVector(random), species.leafSize * 0.3)
    const direction = along.clone().addScaledVector(randomVector(random), species.leafScatter)
    direction.y -= 0.12 + species.twigDroop * 0.25
    leaves.push({ position, direction: direction.normalize(), random: random(), light: 1 })
  }
}

/** Stretch the skeleton so the crown really has the height and radius the species asks for */
function fitCrown({ species, height, limbs, leaves }: { species: TreeSpecies; height: number; limbs: Limb[]; leaves: Leaf[] }) {
  const radius = species.crownRadius * height
  const centre = leaves.reduce((sum, { position }) => sum.add(position), new Vector3()).divideScalar(leaves.length)
  const tops = leaves.map(({ position }) => position.y).sort((a, b) => b - a)
  const reaches = leaves.map(({ position }) => Math.hypot(position.x - centre.x, position.z - centre.z)).sort((a, b) => b - a)
  const tall = (height - species.leafSize * 0.4) / tops[Math.floor(tops.length * 0.012)]
  const wide = radius / reaches[Math.floor(reaches.length * 0.04)]
  const scale = new Vector3(wide, tall, wide)
  centre.multiply(scale)
  for (const { points } of limbs) for (const point of points) pullIn({ point: point.multiply(scale), centre, radius })
  for (const { position } of leaves) pullIn({ point: position.multiply(scale), centre, radius })
}

/** Shorten the few branches that reach far beyond the crown, whose leaves would float once their twigs are too thin to see */
function pullIn({ point, centre, radius }: { point: Vector3; centre: Vector3; radius: number }) {
  const reach = Math.hypot(point.x - centre.x, point.z - centre.z)
  // the foot of a leaning trunk stays where it is
  if (reach <= radius || point.y < centre.y * 0.4) return
  const nearer = (radius + (reach - radius) * 0.3) / reach
  point.x = centre.x + (point.x - centre.x) * nearer
  point.z = centre.z + (point.z - centre.z) * nearer
}

function profile({ crownProfile: [low, middle, high], crownWidest }: TreeSpecies, t: number) {
  if (t < crownWidest) return MathUtils.lerp(low, middle, Math.sin((t / crownWidest) * Math.PI * 0.5))
  return MathUtils.lerp(middle, high, Math.pow((t - crownWidest) / (1 - crownWidest), 1.6))
}

function randomVector(random: Random) {
  return new Vector3(random() - 0.5, random() - 0.5, random() - 0.5)
}

function tilt(azimuth: number, degrees: number) {
  const angle = degrees * MathUtils.DEG2RAD
  return new Vector3(Math.cos(azimuth) * Math.sin(angle), Math.cos(angle), Math.sin(azimuth) * Math.sin(angle))
}

function sample(points: Vector3[], t: number) {
  const f = MathUtils.clamp(t, 0, 0.9999) * (points.length - 1)
  const i = Math.floor(f)
  return points[i].clone().lerp(points[i + 1], f - i)
}

function sampleRadius(radii: number[], t: number) {
  const f = MathUtils.clamp(t, 0, 0.9999) * (radii.length - 1)
  const i = Math.floor(f)
  return MathUtils.lerp(radii[i], radii[i + 1], f - i)
}
