import type { Node } from 'three/webgpu'
import { dFdx, dFdy, float, fract, If, int, mix, select, sin, smoothstep, texture, time, vec2, vec4 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { currentLayer } from '../litter/litter-map-layout'
import { readCourseCells } from '../weather/read-water-map'
import { courseRange } from '../weather/water-size'

/** The picture of running water lies so many times on one turn of the course, along and across; the second one overtakes the first by its pace */
const layers = [{ along: 5, across: 5, pace: 1, share: 0.75 }, { along: 3, across: 3, pace: 1.18, share: 0.6 }]
/** Metres around the middle of a wheel that water cannot enter, up to which its way bends, and in front of which it piles up */
const wheel = { radius: 0.17, bends: 0.8, piles: 0.42, steep: 0.55 }
/** Metres per second from which on water is broken */
const calm = 0.2
const broken = 0.85

/**
 * Waves of running water: slope along x and z, height from -.5 to .5, and what drifts, foam above and dirt below 0.
 * The baked course tells how many seconds a place is from the drain and how far aside, so that a picture laid on both moves along every bend at the speed of the water, without a seam and without beginning anew. Where waters part or meet no course suits both sides, and the baked trust lets the waves fade. thin leaves out the second picture, for a film of rain
 */
export function findCurrent({ environment, at, thin }: { environment: Environment; at: Node<'vec2'>; thin: Node<'bool'> }) {
  const { cells, share, trust } = readCourseCells({ environment, at })
  // the course is told in turns, whose whole numbers are lost: neighbours are never half a turn apart
  const [first, right, below, last] = cells
  const [b, c, d] = [right, below, last].map(({ turns }) => fract(turns.sub(first.turns).add(0.5)).sub(0.5).toVar())
  const twist = d.sub(b).sub(c).toVar()
  const perX = b.add(twist.mul(share.y)).toVar()
  const perZ = c.add(twist.mul(share.x)).toVar()
  const turns = first.turns.add(b.mul(share.x)).add(perZ.mul(share.y)).toVar()
  const uphill = vec2(perX.x, perZ.x).mul(courseRange.seconds).toVar()
  const slowness = uphill.length().max(0.05).toVar()
  const down = uphill.div(slowness).negate().toVar()
  const over = vec2(perX.y, perZ.y).mul(courseRange.metres).toVar()
  const wide = over.length().max(0.05).toVar()
  const aside = over.div(wide).toVar()
  const speed = slowness.reciprocal().toVar()
  const place = turns.add(vec2(sin(at.y.mul(1.3).add(sin(at.x.mul(0.7)))), sin(at.x.mul(1.1).add(sin(at.y.mul(0.9))))).mul(vec2(0.004, 0.006))).toVar()
  const wheels = bendAroundWheel({ cells, down, aside, slowness, place })
  const pixel = [dFdx(at), dFdy(at)].map((step) => perX.mul(step.x).add(perZ.mul(step.y)).toVar())
  const waves = readLayer({ environment, place, pixel, layer: layers[0] }).toVar()
  // only the first picture moves exactly as the water, so what drifts is taken from it alone
  If(thin.not(), () => {
    waves.xyz.addAssign(readLayer({ environment, place, pixel, layer: layers[1] }).xyz)
  })
  const rough = smoothstep(calm, broken, speed).mul(0.75).add(0.45)
  // the picture rises upstream, against the way down
  const slope = down.mul(waves.x.negate()).add(aside.mul(waves.y)).mul(rough).add(wheels.slope)
  // fast water carries more foam, and it gathers in front of wheels and behind them
  const drift = select(waves.w.greaterThan(0), waves.w.mul(smoothstep(0.25, 0.7, speed).mul(0.7).add(0.3)).add(wheels.foam.mul(waves.w.mul(2).add(0.35))), waves.w.add(wheels.foam.mul(0.4)))
  return vec4(slope, waves.z.mul(rough).add(wheels.pile), drift).mul(trust)
}

/** Slopes along and across the flow, height and what drifts of one picture; pixel holds the course that one pixel of the screen covers */
function readLayer({ environment, place, pixel, layer: { along, across, pace, share } }: { environment: Environment; place: Node<'vec2'>; pixel: Node<'vec2'>[]; layer: typeof layers[number] }) {
  const size = vec2(along, across)
  const moved = place.add(vec2(time.mul(pace / courseRange.seconds), 0)).mul(size).add(vec2(0, along * 0.37))
  const found = texture(environment.cover.tile, moved).depth(int(currentLayer)).grad(pixel[0].mul(size), pixel[1].mul(size)).sub(128 / 255).mul(2).toVar()
  return vec4(found.yz.mul(share), found.x.mul(share * 0.5), found.w)
}

/** Leads the water around the nearest wheel as an ideal flow passes a post, by moving the place in the picture; gives the slope and height of what piles up before it, and foam */
function bendAroundWheel({ cells, down, aside, slowness, place }: { cells: ReturnType<typeof readCourseCells>['cells']; down: Node<'vec2'>; aside: Node<'vec2'>; slowness: Node<'float'>; place: ReturnType<Node<'vec2'>['toVar']> }) {
  // every corner knows the way from itself, of which the shortest counts
  const toWheel = cells.map(({ wheel: way, away }) => way.add(away).toVar()).reduce<Node<'vec2'>>((best, one) => select(one.length().lessThan(best.length()), one, best).toVar(), vec2(9)).toVar()
  const slope = vec2(0).toVar()
  const [pile, foam] = [float(0).toVar(), float(0).toVar()]
  const far = toWheel.length().max(0.02).toVar()
  If(far.lessThan(wheel.bends), () => {
    const past = toWheel.dot(down).negate().toVar()
    const beside = toWheel.dot(aside).negate().toVar()
    const push = float(wheel.radius ** 2).div(far.max(wheel.radius).pow(2)).mul(smoothstep(wheel.bends, 0.35, far))
    place.addAssign(vec2(past.mul(slowness).negate().div(courseRange.seconds), beside.negate().div(courseRange.metres)).mul(push))
    const before = smoothstep(-0.1, 0.8, past.negate().div(far))
    const near = smoothstep(wheel.piles, wheel.radius, far).mul(before).toVar()
    const strong = smoothstep(0.15, 0.6, slowness.reciprocal())
    // standing waves in front, a hollow behind
    slope.assign(toWheel.div(far).mul(sin(far.mul(48)).mul(0.6).sub(0.7)).mul(near).mul(strong).mul(wheel.steep))
    pile.assign(near.mul(strong).mul(0.6).sub(smoothstep(0.35, 0.15, far).mul(before.oneMinus()).mul(strong).mul(0.3)))
    const wake = smoothstep(0, 0.2, past).mul(smoothstep(wheel.bends, 0.25, past)).mul(smoothstep(0.24, 0.08, beside.abs().sub(past.mul(0.08))))
    foam.assign(mix(wake.mul(0.7), float(1), smoothstep(0.3, wheel.radius, far).mul(before)).mul(strong))
  })
  return { slope, pile, foam }
}
