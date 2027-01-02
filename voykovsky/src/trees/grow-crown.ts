import { MathUtils, Vector3 } from 'three/webgpu'
import type { Branch } from './grow-bare-tree'
import type { Habit } from './tree-species'

/** A fork or an end of the crown; the first ones are the trunk */
interface Knot { place: Vector3; parent: number; children: number[]; weight: number }

/** Rounds of evening out the bends, and how far each moves a knot */
const rounds = 7
const evening = 0.45

/** Grows the crown from the trunk: each twig joins the wood at the place from which it is reached most directly, seen from the root as well as from its neighbours. So branches fork again and again and none turns back round the crown. limb is the radius of the thickest one where the trunk ends */
export function growCrown({ trunk, radius, base, tips, habit, tipRadius, thicken, random }: { trunk: Vector3[]; radius: number; base: number; tips: Vector3[]; habit: Habit; tipRadius: number; thicken: (twigs: number) => number; random: () => number }) {
  const first = Math.min(Math.max(trunk.findIndex(({ y }) => y >= base), 1), trunk.length - 2)
  const stem = trunk.slice(first)
  const knots = joinTips({ stem, tips, habit })
  for (let i = knots.length - 1; i >= stem.length; i--) knots[knots[i].parent].weight += knots[i].weight
  for (const { children } of knots) children.sort((a, b) => knots[b].weight - knots[a].weight)
  evenOut({ knots, count: stem.length })
  const branches: Branch[] = []
  const starts = knots.slice(0, stem.length).flatMap(({ children }, from) => children.filter((child) => child >= stem.length).map((child) => ({ from, child, order: 1, most: radius * 0.85 })))
  for (let start = starts.pop(); start; start = starts.pop()) {
    const { from, child, order, most } = start
    const line = [knots[from].place]
    const thick = [Math.min(thicken(knots[child].weight), most)]
    let thickest = thick[0]
    for (let at: number | undefined = child; at !== undefined; at = knots[at].children[0]) {
      const { place, children, weight } = knots[at]
      const own = Math.min(thicken(weight), thickest)
      line.push(place)
      thick.push(own)
      for (const other of children.slice(1)) starts.push({ from: at, child: other, order: order + 1, most: own * 0.9 })
      thickest = own
    }
    branches.push({ ...finish({ line, thick, habit, tipRadius, random }), order, weight: knots[child].weight })
  }
  const top = trunk[trunk.length - 1]
  const limb = Math.max(...branches.filter(({ points }) => points[0].equals(top)).map(({ radii }) => radii[0]), tipRadius * 4)
  return { branches, limb }
}

/** Joins the nearest twig to the wood one after the other; the way back to the ground counts, and so does growing downwards */
function joinTips({ stem, tips, habit: { balance = 0.5, climb = 0.5 } }: { stem: Vector3[]; tips: Vector3[]; habit: Habit }) {
  const knots: Knot[] = stem.map((place, i) => ({ place, parent: i - 1, children: [], weight: 0 }))
  // no place on the trunk is nearer to the ground than its end, so the thickest limbs carry on where it ends
  const paths = stem.map(() => 0)
  const xs = Float64Array.from(tips, ({ x }) => x)
  const ys = Float64Array.from(tips, ({ y }) => y)
  const zs = Float64Array.from(tips, ({ z }) => z)
  const costs = new Float64Array(tips.length).fill(Infinity)
  const parents = new Int32Array(tips.length)
  // the open ones stand in front in all these lists
  const open = Int32Array.from(tips, (_, i) => i)
  for (let from = 0, count = tips.length; count > 0; from++) {
    const { place: { x, y, z } } = knots[from]
    const back = balance * paths[from]
    let next = 0
    let least = Infinity
    for (let i = 0; i < count; i++) {
      const dx = xs[i] - x
      const dy = ys[i] - y
      const dz = zs[i] - z
      const length = Math.sqrt(dx * dx + dy * dy + dz * dz)
      const cost = length * (1 + climb + balance) - climb * dy + back
      if (cost < costs[i]) {
        costs[i] = cost
        parents[i] = from
      }
      if (costs[i] < least) {
        least = costs[i]
        next = i
      }
    }
    // the whole trunk is there before the first twig joins
    if (from < stem.length - 1) continue
    const tip = open[next]
    const parent = parents[next]
    count--
    for (const list of [open, xs, ys, zs, costs, parents]) list[next] = list[count]
    knots[parent].children.push(knots.length)
    knots.push({ place: tips[tip].clone(), parent, children: [], weight: 1 })
    paths.push(paths[parent] + tips[tip].distanceTo(knots[parent].place))
  }
  return knots
}

/** Pulls every knot towards the line between its parent and its main branch, heavy wood most */
function evenOut({ knots, count }: { knots: Knot[]; count: number }) {
  for (let round = 0; round < rounds; round++) {
    for (let i = count; i < knots.length; i++) {
      const { place, parent, children, weight } = knots[i]
      if (children.length === 0) continue
      const middle = knots[parent].place.clone().lerp(knots[children[0]].place, 0.5)
      place.lerp(middle, evening * Math.min(0.25 + Math.log10(weight) * 0.35, 1))
    }
  }
}

/** Rounds off the corners, adds small kinks, and a free end that hangs or turns up to the light */
function finish({ line, thick, habit: { crook, tail, hang, lift }, tipRadius, random }: { line: Vector3[]; thick: number[]; habit: Habit; tipRadius: number; random: () => number }) {
  const points = [line[0]]
  const radii = [thick[0]]
  for (let i = 1; i < line.length; i++) {
    const [before, from, to, after] = [line[Math.max(i - 2, 0)], line[i - 1], line[i], line[Math.min(i + 1, line.length - 1)]]
    const length = from.distanceTo(to)
    const middle = from.clone().add(to).multiplyScalar(0.5625).addScaledVector(before, -0.0625).addScaledVector(after, -0.0625)
    points.push(middle.addScaledVector(randomVector(random), length * crook * 0.22), to)
    // most of the thickness goes at the fork itself
    radii.push(MathUtils.lerp(thick[i], thick[i - 1], i === 1 ? 0.3 : 0.15), thick[i])
  }
  const last = points[points.length - 1]
  const end = last.clone().sub(points[points.length - 2]).normalize().addScaledVector(randomVector(random), 0.8)
  const length = tail * (0.5 + random())
  for (const share of [0.5, 0.5]) {
    end.y += lift * 0.4 - hang * 0.8
    points.push(points[points.length - 1].clone().addScaledVector(end.normalize(), length * share))
  }
  radii.push(tipRadius * 0.85, tipRadius * 0.65)
  return { points: points.map((point) => point.clone()), radii: radii.map((radius, i) => (i < radii.length - 2 ? Math.max(radius, tipRadius) : radius)) }
}

function randomVector(random: () => number) {
  return new Vector3(random() - 0.5, random() - 0.5, random() - 0.5)
}
