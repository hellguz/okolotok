import type { Node } from 'three/webgpu'
import { dFdx, dFdy, float, int, max, mix, select, sign, smoothstep, step, texture, vec2, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { readShelter } from '../weather/read-shelter'
import { wayMap } from '../weather/way-map'
import { whereSeen } from './where-seen'

/** Metres from the middle of a tyre up to which the snow is pressed fully and not at all */
const wheel = { full: 0.09, reach: 0.37 }
/** The same where a road is worn clear: cars there do not keep to one line, so the tracks of a lane grow together. Uneven is the share by which that changes along the road */
const wide = { full: 0.5, reach: 1.2, uneven: 0.8 }
/** Change of the map per metre above which it is not the side of a track but the end of a way, which would show as a thin line across the lane: where tracks begin to fade and where nothing is left */
const closing = { from: 5, to: 9 }
/** Share of the ruts that is left there */
const flat = 0.25
/** Metres over which other cars take another line, and by how much; the ways themselves already wander, and keep clear of what stands beside them */
const wander = { length: 140, few: 0.7, aside: 0.1 }
/** Metres to the places where the ways are read again to find the direction away from the car */
const far = 0.7
/** Metres of the streaks that tyres draw along the road: across it, and until they change */
const streak = { width: 2.6, length: 37 }
/** How much the snow of a road gives way to the few cars beside the usual line, to chance, and how steep ruts and streaks are */
const [rare, chance] = [0.72, 0.55]
const steepness = { rut: 0.3, streak: 0.55 }

/** What wheels do to snow; clear is from find-road-clear.ts, 0 beside the ways of cars: wear from 0 to about 1 in the middle of a track, how much drips there from under cars, and the slope of ruts and streaks. Four more texture reads, on ways only */
export function findRoadWear({ at, ways, clear, environment }: { at: Node<'vec2'>; ways: Node<'vec3'>; clear: Node<'float'>; environment: Environment }) {
  const [wear, under, slope] = [float(0).toVar(), float(0).toVar(), vec2(0).toVar()]
  const most = ways.x.max(ways.y).max(ways.z)
  // outside of the branch, where the graphics card can compare neighbouring pixels
  const steep = findSteepness({ at, ways })
  whereSeen(step(0.02, most), () => {
    const { tile } = environment.cover
    // cars leave their line long before the asphalt is bare
    const loose = smoothstep(0, 1, clear.sqrt()).toVar()
    const isSide = smoothstep(closing.to, closing.from, steep).toVar()
    // metres from the nearest line of a tyre, less than 0 between the wheels, in the layer where one is nearest
    const away = ways.sub(wayMap.edge).negate().toVar()
    const near = away.abs().toVar()
    const layer = select(near.x.lessThanEqual(near.y.min(near.z)), vec3(1, 0, 0), select(near.y.lessThanEqual(near.z), vec3(0, 1, 0), vec3(0, 0, 1))).toVar()
    const beside = away.dot(layer).toVar()
    const swing = texture(tile, at.div(wander.length)).depth(int(0)).sub(0.5).toVar()
    const spread = swing.a.mul(wide.uneven).add(1)
    const tyre = { full: mix(wheel.full, spread.mul(wide.full), loose).toVar(), reach: mix(wheel.reach, spread.mul(wide.reach), loose).toVar() }
    const many = findTrack({ distance: beside, tyre })
    const shift = swing.r.mul(wander.few).add(wander.aside).toVar()
    const others = findTrack({ distance: beside.add(shift), tyre })
    // all three layers count here, and the streaks go by the distance alone: else snow would break off sharply where another way gets nearer
    const few = smoothstep(vec3(tyre.reach), vec3(tyre.full), away.add(shift).abs()).mul(isSide).toVar()
    // lanes and turns that lie close together or cross make one patch
    const all = smoothstep(vec3(tyre.reach), vec3(tyre.full), away.abs()).mul(isSide).dot(vec3(1)).min(1)
    const lines = texture(tile, vec2(near.x.min(near.y).min(near.z).div(streak.width), at.dot(vec2(1, 0.6)).div(streak.length))).depth(int(0)).toVar()
    const onWay = smoothstep(0, 0.5, most).toVar()
    wear.assign(max(mix(many.pressed.mul(isSide.dot(layer)), all, loose), few.x.max(few.y).max(few.z).mul(rare)).add(lines.r.sub(0.5).mul(chance)).mul(onWay))
    const rut = many.slope.add(others.slope.mul(rare)).mul(-steepness.rut).add(lines.g.sub(0.5).mul(sign(beside)).mul(steepness.streak)).mul(mix(1, flat, clear))
    under.assign(smoothstep(0.7, -0.3, most.sub(wayMap.edge).negate()).mul(lines.r.mul(0.6).add(0.5)))
    slope.assign(findAway({ at, ways, layer, environment }).mul(rut).mul(onWay).mul(isSide.dot(layer)))
  })
  return { wear, under, slope }
}

/** How much each layer of the map changes per metre, seen from this pixel to the next; costs no texture read */
function findSteepness({ at, ways }: { at: Node<'vec2'>; ways: Node<'vec3'> }) {
  const [right, down] = [dFdx(at), dFdy(at)].map((stride) => stride.length().max(0.0001))
  return dFdx(ways).abs().div(right).max(dFdy(ways).abs().div(down)).toVar()
}

/** A tyre at a distance from the middle of its line: how far it presses the snow, and which way the snow rises from there */
function findTrack({ distance, tyre }: { distance: Node<'float'>; tyre: { full: Node<'float'>; reach: Node<'float'> } }) {
  const beside = distance.toVar()
  const pressed = smoothstep(tyre.reach, tyre.full, beside.abs()).toVar()
  return { pressed, slope: pressed.mul(pressed.oneMinus()).mul(4).mul(sign(beside)) }
}

/** Direction on the map away from the middle of the car. Read again a little further, because the graphics card reads between two pixels in steps, which would show as rings */
function findAway({ at, ways, layer, environment }: { at: Node<'vec2'>; ways: Node<'vec3'>; layer: Node<'vec3'>; environment: Environment }) {
  const [east, south] = [vec2(far, 0), vec2(0, far)].map((aside) => {
    const place = at.add(aside)
    return ways.sub(readShelter({ environment, place: vec3(place.x, 0, place.y) }).gba).dot(layer)
  })
  const way = vec2(east, south).toVar()
  return way.div(way.length().max(0.02))
}
