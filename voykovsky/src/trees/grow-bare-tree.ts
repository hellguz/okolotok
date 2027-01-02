import { MathUtils, Vector3 } from 'three/webgpu'
import { createRandom } from '../geometry/create-random'
import { growCrown } from './grow-crown'
import { growSkeleton } from './grow-skeleton'
import { pickTwigTips } from './pick-twig-tips'
import type { Habit, TreeSpecies } from './tree-species'

type Random = () => number

/** One branch from its fork to its tip: order 0 is the trunk, weight the number of twigs it carries */
export interface Branch { points: Vector3[]; radii: number[]; order: number; weight: number }

interface Shape { habit: Habit; random: Random; branches: Branch[]; thicken: (twigs: number) => number }

interface Start { from: Vector3; heading: Vector3; tips: Vector3[]; order: number; most: number }

/** Radius of a branch at its tip, metres */
const tipRadius = 0.0017
const trunkSteps = 22
/** Above 1 puts more trunk rings near the ground */
const ringBias = 1.7
const golden = 2.39996
/** Extra thickness of the lowest metre or two, 0-1 of the radius */
const buttSwell = 0.14
/** Street trees are pruned up to this height, metres, but not beyond this share of their height */
const clearance = 2.6
const mostBare = 0.36
/** Twigs from which a branch counts as wood that keeps its own direction */
const heavy = 60
/** Below this many twigs a branch forks almost evenly */
const bushy = 24

/** The leafless tree within the crown of a summer tree: branches fork from the trunk on until each reaches one of the evenly spread places where leaves would be */
export function growBareTree({ species, habit, height, seed }: { species: TreeSpecies; habit: Habit; height: number; seed: number }) {
  const { species: grown, leaves } = growSkeleton({ species, height, seed })
  const random = createRandom(seed + 77)
  const tips = pickTwigTips({ leaves, random, count: Math.round(habit.twigs * MathUtils.clamp(Math.pow(height / species.height, 0.8), 0.35, 1.25)), hollow: habit.hollow })
  const branches: Branch[] = []
  const { stems, trunkRadius } = grown
  for (let stem = 0; stem < stems; stem++) {
    const own = stems === 1 ? tips : tips.filter(({ x, z }) => Math.floor(((Math.atan2(z, x) / Math.PI) * 0.5 + 0.5) * stems) % stems === stem)
    if (own.length < 4) continue
    const growth = Math.log((trunkRadius * 0.9) / tipRadius) / Math.log(own.length)
    const shape = { habit, random, branches, thicken: (twigs: number) => tipRadius * Math.pow(twigs, growth) }
    growTrunk({ ...shape, tips: own, height, radius: trunkRadius, flare: grown.rootFlare, stem, stems })
  }
  return branches.sort((a, b) => b.weight - a.weight)
}

/** The trunk gives off its limbs one by one; where it ends it forks into the rest of the crown */
function growTrunk({ tips, height, radius, flare, stem, stems, ...shape }: Shape & { tips: Vector3[]; height: number; radius: number; flare: number; stem: number; stems: number }) {
  const { habit, random } = shape
  const middle = findMiddle(tips)
  const leader = Math.max(habit.leader, Math.min(clearance / height, mostBare)) * (0.88 + random() * 0.24)
  const top = Math.min(leader, 0.97) * height
  const isWhole = leader > 0.8
  const angle = (stem / stems) * Math.PI * 2
  const foot = stems === 1 ? new Vector3() : new Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(radius * 1.6)
  const lean = habit.lean * (0.3 + random() * 0.9)
  const heading = random() * Math.PI * 2
  // the trunk aims at the middle of its crown, but leans and winds on the way
  const goal = stems === 1 ? new Vector3(middle.x * 0.5 + Math.cos(heading) * lean * top, top, middle.z * 0.5 + Math.sin(heading) * lean * top) : middle.clone().multiplyScalar(top / Math.max(middle.y, 0.1)).setY(top)
  const phase = random() * 6
  const winding = habit.crook * Math.min(top * 0.035, 0.28)
  const points: Vector3[] = []
  for (let i = 0; i <= trunkSteps; i++) {
    const t = Math.pow(i / trunkSteps, isWhole ? 1.25 : ringBias)
    const sway = winding * Math.sin(Math.min(t * 3, 1) * Math.PI * 0.5)
    points.push(new Vector3(MathUtils.lerp(foot.x, goal.x, t * (0.6 + 0.4 * t)) + Math.sin(t * 6 + phase) * sway - Math.sin(phase) * sway, t * (top + 0.25) - 0.25, MathUtils.lerp(foot.z, goal.z, t * (0.6 + 0.4 * t)) + Math.sin(t * 4.6 + phase * 2) * sway - Math.sin(phase * 2) * sway))
  }
  const isSpreading = habit.balance !== undefined
  const { limbs, rest } = isSpreading ? { limbs: [], rest: tips } : shareTips({ tips, points, top, habit, random })
  const low = Math.min(...tips.map((tip) => tip.y))
  const crown = isSpreading ? growCrown({ trunk: points, radius, base: Math.min(Math.max(low * 0.8, top * habit.limbsFrom), top * 0.9), tips, habit, tipRadius, thicken: shape.thicken, random }) : undefined
  const end = crown ? crown.limb * 1.06 : isWhole ? tipRadius * 2 : Math.max(shape.thicken(Math.max(rest.length, 2)), radius * 0.55)
  const radii = points.map(({ y }) => {
    const above = Math.max(y, 0)
    const taper = isWhole ? Math.pow(1 - above / top, 0.85) : 1 - above / top
    return end + (radius - end) * taper + radius * Math.max(1 - above / top, 0) * (flare * Math.exp(-above / (radius * 1.1)) + buttSwell * Math.exp(-above / (radius * 8)))
  })
  shape.branches.push({ points, radii, order: 0, weight: 1e6 })
  if (crown) {
    // a rounded end closes the crotch between the limbs
    points.push(points[trunkSteps].clone().addScaledVector(points[trunkSteps].clone().sub(points[trunkSteps - 1]).normalize(), end * 0.7))
    radii.push(end * 0.45)
    shape.branches.push(...crown.branches)
    return
  }
  for (const { at, own } of limbs) {
    const from = sample(points, at)
    const out = findMiddle(own).sub(from)
    const steep = habit.limbAngle * MathUtils.DEG2RAD
    const level = Math.max(Math.hypot(out.x, out.z), 0.01)
    const start = new Vector3((out.x / level) * Math.sin(steep), Math.cos(steep), (out.z / level) * Math.sin(steep))
    growBranch({ ...shape, from, heading: start, tips: own, order: 1, most: sampleValue(radii, at) * 0.62 })
  }
  if (rest.length > 0) growBranch({ ...shape, from: points[trunkSteps], heading: points[trunkSteps].clone().sub(points[trunkSteps - 2]).normalize(), tips: rest, order: 1, most: end })
}

/** Each twig belongs to the limb that leaves the trunk nearest to its own height and side; what is above the trunk is the rest */
function shareTips({ tips, points, top, habit, random }: { tips: Vector3[]; points: Vector3[]; top: number; habit: Habit; random: Random }) {
  const low = Math.min(...tips.map(({ y }) => y))
  const base = Math.max(Math.min(low * 0.9, top * 0.8), top * habit.limbsFrom)
  const slots = Array.from({ length: habit.limbs }, (_, i) => {
    const y = MathUtils.lerp(base, top * 0.985, (i + random() * 0.7) / habit.limbs)
    const own: Vector3[] = []
    return { y, heading: i * golden + (random() - 0.5) * 0.8, own, at: 0 }
  })
  const rest: Vector3[] = []
  const gap = (top - base) / Math.max(habit.limbs, 1)
  for (const tip of tips) {
    const trunk = sample(points, Math.min(tip.y / top, 1))
    const [dx, dz] = [tip.x - trunk.x, tip.z - trunk.z]
    const origin = tip.y - Math.hypot(dx, dz) * habit.rise
    if (slots.length === 0 || (origin > top && habit.leader < 0.8)) {
      rest.push(tip)
      continue
    }
    const side = Math.atan2(dz, dx)
    const costs = slots.map(({ y, heading }) => Math.abs(origin - y) / (gap * 3.5) + (1 - Math.cos(side - heading)) * 1.4)
    slots[costs.indexOf(Math.min(...costs))].own.push(tip)
  }
  const limbs = slots.filter(({ own }) => own.length > 0).map(({ y, own }) => ({ own, at: findAlong({ points, y }) }))
  return { limbs, rest }
}

/** One branch up to its tip; at each fork it hands a part of its twigs to a side branch */
function growBranch({ from, heading, tips, order, most, ...shape }: Shape & Start) {
  const { habit, random, branches, thicken } = shape
  const points = [from.clone()]
  const radii = [Math.min(thicken(tips.length), most)]
  let [left, run, place, thickest] = [tips, heading.clone(), from.clone(), radii[0]]
  while (left.length > 1) {
    const way = findMiddle(left).sub(place)
    const far = way.length()
    const step = Math.max(far * habit.lead * (0.75 + random() * 0.5), 0.03)
    const isHeavy = left.length > heavy
    const aim = way.divideScalar(Math.max(far, 0.001)).multiplyScalar(isHeavy ? 0.75 : 1.1).add(run).addScaledVector(randomVector(random), habit.crook * (isHeavy ? 1 : 0.8))
    aim.y += isHeavy ? habit.lift : habit.lift * 0.5 - habit.hang * 0.25
    aim.normalize()
    const parts = isHeavy ? 3 : 2
    for (let i = 1; i <= parts; i++) {
      run = run.clone().lerp(aim, i / parts).addScaledVector(randomVector(random), habit.crook * 0.35).normalize()
      place = place.clone().addScaledVector(run, step / parts)
      points.push(place)
      // most of the thickness goes at the fork itself
      radii.push(Math.min(thicken(left.length), thickest) * (1 - 0.05 * i))
    }
    const { side, main } = splitTips({ tips: left, place, run, share: MathUtils.lerp(left.length > bushy ? habit.share : 0.38, 0.5, random() * random()), random })
    thickest = radii[radii.length - 1]
    growBranch({ ...shape, from: place, heading: turnTowards({ run, goal: findMiddle(side).sub(place).normalize(), most: habit.forkAngle * (0.7 + random() * 0.5) }), tips: side, order: order + 1, most: thickest * 0.9 })
    left = main
  }
  const [tip] = left
  const reach = Math.max(place.distanceTo(tip), 0.05)
  const bow = place.clone().addScaledVector(run, reach * 0.45).lerp(place.clone().lerp(tip, 0.5), 0.45).addScaledVector(randomVector(random), reach * habit.crook * 0.4)
  points.push(bow, tip.clone())
  radii.push(Math.min(tipRadius * 1.35, thickest), tipRadius)
  // fine ends hang by their own weight, or turn up to the light
  if (habit.tail > 0) {
    const end = tip.clone().sub(bow).normalize().addScaledVector(randomVector(random), 0.7)
    end.y -= habit.hang * 1.6 - habit.lift * 0.5
    const length = habit.tail * (0.4 + random() * 0.9)
    points.push(tip.clone().addScaledVector(end.normalize(), length * 0.5))
    end.y -= habit.hang * 0.8
    points.push(points[points.length - 1].clone().addScaledVector(end.normalize(), length * 0.5))
    radii.push(tipRadius * 0.85, tipRadius * 0.65)
  }
  branches.push({ points, radii, order, weight: tips.length })
}

/** Cut the twigs in two across the direction in which they spread most, seen along the branch */
function splitTips({ tips, place, run, share, random }: { tips: Vector3[]; place: Vector3; run: Vector3; share: number; random: Random }) {
  const across = (Math.abs(run.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).cross(run).normalize()
  const other = run.clone().cross(across)
  const flat = tips.map((tip) => {
    const [dx, dy, dz] = [tip.x - place.x, tip.y - place.y, tip.z - place.z]
    return { tip, u: dx * across.x + dy * across.y + dz * across.z, v: dx * other.x + dy * other.y + dz * other.z }
  })
  let [mu, mv] = [0, 0]
  for (const { u, v } of flat) [mu, mv] = [mu + u / flat.length, mv + v / flat.length]
  let [uu, vv, uv] = [0, 0, 0]
  for (const { u, v } of flat) [uu, vv, uv] = [uu + (u - mu) ** 2, vv + (v - mv) ** 2, uv + (u - mu) * (v - mv)]
  const angle = 0.5 * Math.atan2(2 * uv, uu - vv) + (random() - 0.5) * 0.5 + (random() < 0.5 ? Math.PI : 0)
  const [cosine, sine] = [Math.cos(angle), Math.sin(angle)]
  flat.sort((a, b) => a.u * cosine + a.v * sine - b.u * cosine - b.v * sine)
  const count = MathUtils.clamp(Math.round(tips.length * share), 1, tips.length - 1)
  const sorted = flat.map(({ tip }) => tip)
  // the thicker part goes on as straight as it can, or branches would curl round the crown
  const parts = [{ side: sorted.slice(0, count), main: sorted.slice(count) }, { side: sorted.slice(tips.length - count), main: sorted.slice(0, tips.length - count) }]
  const [first, last] = parts.map(({ main }) => findMiddle(main).sub(place).normalize().dot(run))
  return first >= last ? parts[0] : parts[1]
}

/** Turn a direction towards a goal, but by no more degrees than given */
function turnTowards({ run, goal, most }: { run: Vector3; goal: Vector3; most: number }) {
  const angle = run.angleTo(goal)
  const share = Math.min(1, (most * MathUtils.DEG2RAD) / Math.max(angle, 0.001))
  const axis = run.clone().cross(goal)
  if (axis.lengthSq() < 1e-8) return run.clone()
  return run.clone().applyAxisAngle(axis.normalize(), angle * share)
}

function findMiddle(tips: Vector3[]) {
  const sum = new Vector3()
  for (const tip of tips) sum.add(tip)
  return sum.divideScalar(tips.length)
}

function findAlong({ points, y }: { points: Vector3[]; y: number }) {
  const i = Math.max(points.findIndex((point) => point.y >= y), 1)
  return (i - 1 + (y - points[i - 1].y) / (points[i].y - points[i - 1].y)) / (points.length - 1)
}

function randomVector(random: Random) {
  return new Vector3(random() - 0.5, random() - 0.5, random() - 0.5)
}

function sample(points: Vector3[], t: number) {
  const f = MathUtils.clamp(t, 0, 0.9999) * (points.length - 1)
  const i = Math.floor(f)
  return points[i].clone().lerp(points[i + 1], f - i)
}

function sampleValue(values: number[], t: number) {
  const f = MathUtils.clamp(t, 0, 0.9999) * (values.length - 1)
  const i = Math.floor(f)
  return MathUtils.lerp(values[i], values[i + 1], f - i)
}
