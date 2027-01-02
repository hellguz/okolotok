import type { Area, Point2 } from '../../world/area'
import { floorHeight } from '../../world/floor-height'
import { groundHeight } from '../../world/ground-height'

type Track = Area['tracks'][number]
/** A point of a drawn track with the height of the ground under the left and the right rail as seen in the direction of travel, and that of the contact wire */
export interface TrackSpot { x: number; z: number; left: number; right: number; wire: number }
/** Numbers of a track and of a point on it, and whether a tram passes it towards higher numbers */
interface Step { track: number; point: number; way: 1 | -1 }
interface Reached { step: Step; before?: string; length: number }

/** The same as in world/street/add-tracks.ts, which draws the rails and wires that trams have to meet */
const railOffset = 0.77
const wireHeight = 5.8
/** Points of two tracks this close are one switch */
const touching = 0.02
/** Cosine of the sharpest turn on a switch */
const straightness = 0.85

/** Points of the drawn tram tracks that lead from the first place past all others, over switches where needed */
export function traceTracks({ area, tracks, places }: { area: Area; tracks: Track[]; places: Point2[] }): TrackSpot[] {
  const lines = tracks.filter(({ kind }) => kind === 'tram')
  const meetings = findMeetings(lines)
  const steps: Step[] = []
  for (let i = 1; i < places.length; i++) steps.push(...findWay({ lines, meetings, from: steps[steps.length - 1] ?? startAt({ lines, place: places[0] }), to: places[i] }).slice(steps.length ? 1 : 0))
  const spots = steps.map((step) => describe({ area, track: lines[step.track], step }))
  // both tracks of a switch have the same point there
  return spots.filter((spot, i) => i === 0 || Math.hypot(spot.x - spots[i - 1].x, spot.z - spots[i - 1].z) > touching)
}

/** Every tram appears at the end of a track */
function startAt({ lines, place }: { lines: Track[]; place: Point2 }): Step {
  const { track, point } = findNearest({ lines, place })
  if (point > 0 && point < lines[track].points.length - 1) throw new Error(`No track begins at ${place}`)
  return { track, point, way: point === 0 ? 1 : -1 }
}

/** Shortest way between two places without turning round */
function findWay({ lines, meetings, from, to }: { lines: Track[]; meetings: Map<string, Step[]>; from: Step; to: Point2 }) {
  const goal = findNearest({ lines, place: to })
  const known = new Map<string, Reached>()
  const open = new Map<string, Reached>([[nameOf(from), { step: from, length: 0 }]])
  while (open.size) {
    const [name, reached] = [...open.entries()].reduce((best, entry) => (entry[1].length < best[1].length ? entry : best))
    const { step, length } = reached
    open.delete(name)
    known.set(name, reached)
    if (step.track === goal.track && step.point === goal.point) return listSteps({ known, last: name })
    for (const other of listNext({ lines, meetings, step })) {
      const next = nameOf(other)
      const total = length + distance(pointOf({ lines, step }), pointOf({ lines, step: other }))
      if (!known.has(next) && (open.get(next)?.length ?? Infinity) > total) open.set(next, { step: other, before: name, length: total })
    }
  }
  throw new Error(`No track leads to ${to}`)
}

function listSteps({ known, last }: { known: Map<string, Reached>; last: string }) {
  const steps: Step[] = []
  for (let at = known.get(last); at; at = at.before ? known.get(at.before) : undefined) steps.push(at.step)
  return steps.reverse()
}

/** The next point of the track, and the same place on tracks that run on from here */
function listNext({ lines, meetings, step }: { lines: Track[]; meetings: Map<string, Step[]>; step: Step }) {
  const { track, point, way } = step
  const steps: Step[] = point + way in lines[track].points ? [{ track, point: point + way, way }] : []
  const others = meetings.get(String(pointOf({ lines, step })))
  if (!others) return steps
  const heading = headingOf({ lines, step })
  for (const other of others) {
    if (other.track === track || !(other.point + other.way in lines[other.track].points)) continue
    const [a, b] = headingOf({ lines, step: other })
    if (a * heading[0] + b * heading[1] > straightness) steps.push(other)
  }
  return steps
}

/** Points that several tracks share, by their coordinates */
function findMeetings(lines: Track[]) {
  const all = new Map<string, Step[]>()
  for (const [track, { points }] of lines.entries()) for (const [point, at] of points.entries()) {
    const steps: Step[] = [{ track, point, way: 1 }, { track, point, way: -1 }]
    all.set(String(at), [...(all.get(String(at)) ?? []), ...steps])
  }
  return new Map([...all].filter(([, steps]) => steps.length > 2))
}

function describe({ area, track, step: { point, way } }: { area: Area; track: Track; step: Step }): TrackSpot {
  const { points } = track
  const at = points[point]
  const [from, to] = [points[Math.max(point - 1, 0)], points[Math.min(point + 1, points.length - 1)]]
  const length = distance(from, to)
  // to the right of the drawn direction
  const side: Point2 = [-(to[1] - from[1]) / length, (to[0] - from[0]) / length]
  const [right, left] = [1, -1].map((hand) => footOf({ area, track, at: [at[0] + side[0] * hand * railOffset, at[1] + side[1] * hand * railOffset] }))
  return { x: at[0], z: at[1], left: way > 0 ? left : right, right: way > 0 ? right : left, wire: findWire({ area, track, point }) }
}

/** The wire is straight between every second point */
function findWire({ area, track, point }: { area: Area; track: Track; point: number }) {
  const { points } = track
  const isHeld = point % 2 === 0 || point === points.length - 1
  if (isHeld) return footOf({ area, track, at: points[point] }) + wireHeight
  const [before, after] = [points[point - 1], points[point + 1]]
  const [a, b] = [distance(before, points[point]), distance(points[point], after)]
  return (footOf({ area, track, at: before }) * b + footOf({ area, track, at: after }) * a) / (a + b) + wireHeight
}

function footOf({ area, track, at: [x, z] }: { area: Area; track: Track; at: Point2 }) {
  return floorHeight({ area, x, z, feet: track.onDeck ? Infinity : groundHeight({ area, x, z }) })
}

function findNearest({ lines, place }: { lines: Track[]; place: Point2 }) {
  const best = { track: 0, point: 0, away: Infinity }
  for (const [track, { points }] of lines.entries()) for (const [point, spot] of points.entries()) {
    const away = distance(spot, place)
    if (away < best.away) Object.assign(best, { track, point, away })
  }
  if (best.away > 1.5) throw new Error(`No tram track passes ${place}`)
  return best
}

function headingOf({ lines, step: { track, point, way } }: { lines: Track[]; step: Step }): Point2 {
  const { points } = lines[track]
  const [from, to] = point + way in points ? [points[point], points[point + way]] : [points[point - way], points[point]]
  const length = distance(from, to)
  return [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
}

function pointOf({ lines, step }: { lines: Track[]; step: Step }) {
  return lines[step.track].points[step.point]
}

function nameOf({ track, point, way }: Step) {
  return `${track} ${point} ${way}`
}

function distance(a: Point2, b: Point2) {
  return Math.hypot(a[0] - b[0], a[1] - b[1])
}
