import { MathUtils } from 'three/webgpu'
import type { CarSpot } from './car-spot'
import type { CarSide } from './find-road-side'
import { fromCarMetres } from './from-car-metres'
import { toCarMetres } from './to-car-metres'

/** A place on the way of a car, the direction there, how clear its tracks are (0-1) and metres since the start */
export interface WayStep { x: number; z: number; ahead: { x: number; z: number }; strength: number; gone: number }

/** Metres between two steps, over which tracks get lost among those of others, and that they reach below the car */
const step = 0.25
const fades = 2.4
const below = 0.7
/** Out of a line of cars: metres sideways, and forwards with and without a car in front */
const aside = { by: 2.1, free: 7, tight: 4.6 }
/** Out of a row: metres straight on and the radius of the turn */
const out = { straight: 3.2, radius: 4.4 }
/** Metres of snow on a usual winter day where cars do not drive */
const lawn = 0.27

interface Options { spot: CarSpot; side: CarSide; others: CarSpot[]; usualAt: (place: { x: number; z: number }) => number }

/** The way from where a car stands to the road, undefined if none leads there */
export function findCarWay({ spot, side, others, usualAt }: Options): WayStep[] | undefined {
  const line = (side === 'left' || side === 'right' ? swingOut({ spot, side, others }) : driveOff({ spot, side })).map((place) => fromCarMetres({ spot, ...place }))
  const isRoad = line.map((place) => usualAt(place) < lawn)
  const reached = isRoad.indexOf(true)
  if (reached < 0) return undefined
  // nobody drives on across the lawn behind the road
  const left = isRoad.indexOf(false, reached)
  const count = left < 0 ? line.length : left
  if (count * step < 2.5) return undefined
  return line.slice(0, count).map(({ x, z }, i) => {
    const [before, after] = [line[Math.max(i - 1, 0)], line[Math.min(i + 1, line.length - 1)]]
    const length = Math.hypot(after.x - before.x, after.z - before.z) || 1
    return { x, z, ahead: { x: (after.x - before.x) / length, z: (after.z - before.z) / length }, strength: MathUtils.smoothstep((count - 1 - i) * step, 0, fades), gone: i * step }
  })
}

/** Forwards or, where another car stands in front, backwards out of a line of cars */
function swingOut({ spot, side, others }: { spot: CarSpot; side: CarSide; others: CarSpot[] }) {
  const { min, max } = spot.box
  const [ahead, behind] = [1, -1].map((way) => Math.min(...others.map((other) => findGap({ spot, other, way }))))
  const way = ahead >= Math.min(behind, 4) ? 1 : -1
  const length = Math.max(ahead, behind) > 4 ? aside.free : aside.tight
  const start = (way > 0 ? max.x : -min.x) - below
  const count = Math.round((length + fades + 1) / step)
  return Array.from({ length: count + 1 }, (_, i) => ({ along: way * (start + i * step), aside: (side === 'left' ? -1 : 1) * aside.by * MathUtils.smootherstep(i * step, 0.2, length) }))
}

/** Metres to a car in the same line */
function findGap({ spot, other, way }: { spot: CarSpot; other: CarSpot; way: number }) {
  const place = toCarMetres({ spot, x: other.x, z: other.z })
  const away = place.along * way
  return other === spot || away < 1 || Math.abs(place.aside) > 1.6 ? 99 : away - spot.box.max.x - other.box.max.x
}

/** Straight out of a row of cars and round into the road */
function driveOff({ spot, side }: { spot: CarSpot; side: CarSide }) {
  const { min, max } = spot.box
  const way = side === 'front' ? 1 : -1
  const start = (way > 0 ? max.x : -min.x) - below
  const turn = (spot.chance * 7.7) % 1 < 0.5 ? 1 : -1
  const count = Math.round((out.straight + (out.radius * Math.PI) / 2 + 1) / step)
  return Array.from({ length: count + 1 }, (_, i) => {
    const angle = Math.min(Math.max(i * step - out.straight, 0) / out.radius, Math.PI / 2)
    const rest = Math.max(i * step - out.straight - (out.radius * Math.PI) / 2, 0)
    return { along: way * (start + Math.min(i * step, out.straight) + Math.sin(angle) * out.radius), aside: turn * ((1 - Math.cos(angle)) * out.radius + rest) }
  })
}
