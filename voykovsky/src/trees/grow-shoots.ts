import { Vector3 } from 'three/webgpu'
import { createRandom } from '../geometry/create-random'
import type { Branch } from './grow-bare-tree'
import type { Habit } from './tree-species'

type Random = () => number

/** Wood thinner than this bears side shoots, one per gap at the usual number of shoots, metres */
const shootBearing = 0.012
const shootGap = 0.36
/** Wood thinner than this bends at each bud, metres */
const budded = 0.0045
/** Distance between the bends of a thin branch, metres; hanging whips are straighter */
const internode = 0.17
const hangingInternode = 0.4
/** How far a bend lies off the straight line, as a share of the distance between bends */
const kink = 0.14
/** Turn of a shoot at each bud, as a share of its direction */
const turn = 0.34
/** Radius of a shoot at its foot and at its tip, metres */
const [foot, tip] = [0.0025, 0.0012]
/** Share of the bends of a shoot that bear a spur */
const spurred = 0.75
/** Radius of the bud at the end of a short spur, metres */
const bud = 0.0027
const golden = 2.39996

/** The last fine wood of a close tree: short side shoots that bend from bud to bud and bear spurs at the bends */
export function growShoots({ branches, habit }: { branches: Branch[]; habit: Habit }) {
  const random = createRandom(branches.length)
  const grown: Branch[] = []
  for (const branch of branches) if (branch.order > 0) addShoots({ branch, habit, random, grown })
  return grown
}

/** Give the thin end of a branch a bend at each bud and let it run out into a fine tip */
export function bendEnd({ branch, habit: { hang } }: { branch: Branch; habit: Habit }): Branch {
  const { points, radii, order } = branch
  const first = radii.findIndex((radius) => radius < budded)
  if (order === 0 || first < 0) return branch
  const from = Math.max(first - 1, 0)
  const bent = points.slice(0, from + 1)
  const widths = radii.slice(0, from + 1)
  const gap = hang > 0.5 ? hangingInternode : internode
  let side = 1
  for (let i = from + 1; i < points.length; i++) {
    const run = points[i].clone().sub(points[i - 1])
    const length = run.length()
    const parts = Math.max(Math.round(length / gap), 1)
    const aside = findAside({ run, angle: order * golden + i * 0.4 })
    for (let part = 1; part <= parts; part++) {
      const t = part / parts
      const place = points[i - 1].clone().addScaledVector(run, t)
      if (part < parts) place.addScaledVector(aside, (length / parts) * kink * side)
      side = -side
      bent.push(place)
      widths.push(radii[i - 1] + (radii[i] - radii[i - 1]) * t)
    }
  }
  widths[widths.length - 1] = Math.min(widths[widths.length - 1], tip)
  return { ...branch, points: bent, radii: widths }
}

function addShoots({ branch: { points, radii }, habit: { shoots, hang, lift }, random, grown }: { branch: Branch; habit: Habit; random: Random; grown: Branch[] }) {
  const first = Math.max(radii.findIndex((radius) => radius < shootBearing), 0)
  let wait = random()
  for (let i = first + 1; i < points.length; i++) {
    const run = points[i].clone().sub(points[i - 1])
    const length = run.length()
    run.normalize()
    wait -= (length / shootGap) * (shoots / 3)
    // a shoot starts at a bud, which is where its branch bends
    while (wait < 0) {
      wait += 0.6 + random() * 0.8
      addShoot({ from: points[i - 1], run, thickest: radii[i - 1], rise: lift * 0.5 - hang * 0.6, random, grown })
    }
  }
}

function addShoot({ from, run, thickest, rise, random, grown }: { from: Vector3; run: Vector3; thickest: number; rise: number; random: Random; grown: Branch[] }) {
  // many short ones and few long ones
  const reach = 0.12 + 0.36 * random() ** 1.4
  const bends = reach > 0.24 ? 3 : 2
  const heading = run.clone().multiplyScalar(0.7).add(findAside({ run, angle: random() * Math.PI * 2 }).multiplyScalar(0.85)).normalize()
  const aside = findAside({ run: heading, angle: random() * Math.PI * 2 })
  const points = [from.clone()]
  const thick = Math.min(thickest, foot)
  const radii = [thick]
  let side = random() < 0.5 ? 1 : -1
  for (let i = 1; i <= bends; i++) {
    const way = heading.clone().addScaledVector(aside, turn * side * (0.7 + random() * 0.6)).normalize()
    points.push(points[i - 1].clone().addScaledVector(way, (reach / bends) * (1.25 - (0.5 * (i - 1)) / (bends - 1))))
    radii.push(thick + (tip - thick) * (i / bends))
    // a spur goes on where the shoot turns away
    if (i < bends && random() < spurred) addSpur({ from: points[i], heading: heading.clone().addScaledVector(aside, side * 0.95).normalize(), thick: radii[i], random, grown })
    heading.y += rise
    heading.normalize()
    side = -side
  }
  grown.push({ points, radii, order: 9, weight: 0 })
}

/** A side twig of one piece; the shortest are hardly more than a bud */
function addSpur({ from, heading, thick, random, grown }: { from: Vector3; heading: Vector3; thick: number; random: Random; grown: Branch[] }) {
  const reach = 0.02 + 0.11 * random() ** 1.5
  grown.push({ points: [from.clone(), from.clone().addScaledVector(heading, reach)], radii: [thick * 0.8, reach < 0.05 ? bud : tip], order: 9, weight: 0 })
}

/** A direction at right angles to another */
function findAside({ run, angle }: { run: Vector3; angle: number }) {
  const across = (Math.abs(run.y) > 0.9 * run.length() ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).cross(run).normalize()
  return across.applyAxisAngle(run.clone().normalize(), angle)
}
