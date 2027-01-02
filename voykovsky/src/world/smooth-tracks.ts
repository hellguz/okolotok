import type { Area, Point2 } from './area'

type Track = Area['tracks'][number]

interface Way { point: Point2; dir: Point2 }

/** Metres between the points of a smooth track */
const pieceLength = 1.25
/** Tracks that meet at a switch run on into each other when they turn less than about 30 degrees; this is the cosine */
const straightness = 0.85
/** Metres before and after the corner of a branch on the map over which it curves away from the main track; long curves as in photo 1292213524530569 */
const turnout = { tram: 9, rail: 20 }
/** How often the points of a tram track move towards their neighbours, which spreads corners of the map over a few metres */
const evenings = 8
/** Metres from another track within which the end of a branch lies on it */
const touching = 0.7

/** Tracks joined where they run on into each other, with branches that curve away from the main track, the corners of the map rounded, and points close enough to follow curves and the ground */
export function smoothTracks(tracks: Track[]): Track[] {
  const joined = joinTracks(tracks)
  const rounded = joined.map((track) => {
    const { points } = track
    const before = findNeighbour({ tracks: joined, track, end: points[0], next: points[1] })
    const after = findNeighbour({ tracks: joined, track, end: points[points.length - 1], next: points[points.length - 2] })
    const path = [before, ...points, after]
    const pieces = points.slice(1).flatMap((_, i) => roundPiece({ before: path[i], from: points[i], to: points[i + 1], after: path[i + 3] }))
    const line = [points[0], ...pieces]
    return { ...track, points: track.kind === 'tram' ? evenOut(line) : line }
  })
  return rounded.map((track) => {
    const started = curveAway({ tracks: rounded, track, points: track.points })
    return { ...track, points: curveAway({ tracks: rounded, track, points: started.reverse() }).reverse() }
  })
}

/** Points of a track whose start, when it lies on another track, leaves that track in a curve that begins before the switch */
function curveAway({ tracks, track, points }: { tracks: Track[]; track: Track; points: Point2[] }) {
  const [node, next] = points
  const main = tracks.find((other) => other !== track && other.kind === track.kind && other.onDeck === track.onDeck && other.points.slice(1, -1).some((point) => distance(point, node) < touching))
  if (!main) return [...points]
  const at = main.points.reduce((best, point, i) => (distance(point, node) < distance(main.points[best], node) ? i : best), 0)
  if (at === 0 || at === main.points.length - 1) return [...points]
  const isAlong = dot(direction(main.points[at - 1], main.points[at + 1]), direction(node, next)) > 0
  const back = isAlong ? main.points.slice(0, at + 1).reverse() : main.points.slice(at)
  const steps = Math.round((track.kind === 'tram' ? turnout.tram : turnout.rail) / pieceLength)
  const [first, last] = [Math.min(steps, back.length - 2), Math.min(steps, Math.floor(points.length / 2) - 1)]
  if (first < 1 || last < 1) return [...points]
  const [from, to] = [back[first], points[last]]
  const curve = curvePiece({ from, to, start: direction(back[first + 1], back[first - 1]), end: direction(points[last - 1], points[last + 1]) })
  return [from, ...curve, ...points.slice(last + 1)]
}

/** The same line with gentler corners; it changes less and less towards its ends, where other tracks run on from it */
function evenOut(points: Point2[]) {
  let line = points
  for (let pass = 0; pass < evenings; pass++) {
    line = line.map((at, i): Point2 => {
      const share = Math.min(i, line.length - 1 - i, evenings) / evenings / 2
      if (!share) return at
      const [a, b] = [line[i - 1], line[i + 1]]
      return [at[0] + ((a[0] + b[0]) / 2 - at[0]) * share, at[1] + ((a[1] + b[1]) / 2 - at[1]) * share]
    })
  }
  return line
}

function joinTracks(tracks: Track[]) {
  const joined = tracks.map((track) => ({ ...track }))
  const nodes = new Map(tracks.flatMap(({ points }) => [points[0], points[points.length - 1]]).map((point) => [String(point), point]))
  for (const node of nodes.values()) {
    const [first, second] = findStraightestPair(joined.filter(({ points }) => isSame(points[0], node) !== isSame(points[points.length - 1], node)), node)
    if (!first || !second) continue
    const start = isSame(first.points[0], node) ? [...first.points].reverse() : first.points
    const rest = isSame(second.points[0], node) ? second.points : [...second.points].reverse()
    first.points = [...start, ...rest.slice(1)]
    joined.splice(joined.indexOf(second), 1)
  }
  return joined
}

function findStraightestPair(tracks: Track[], node: Point2): Track[] {
  let best = -straightness
  let pair: Track[] = []
  for (const [i, first] of tracks.entries()) {
    for (const second of tracks.slice(i + 1)) {
      if (first.kind !== second.kind || first.onDeck !== second.onDeck) continue
      const turn = dot(leave(first, node), leave(second, node))
      if (turn >= best) continue
      best = turn
      pair = [first, second]
    }
  }
  return pair
}

/** Direction in which a track leaves one of its ends */
function leave({ points }: Track, node: Point2) {
  return isSame(points[0], node) ? direction(points[0], points[1]) : direction(points[points.length - 1], points[points.length - 2])
}

/** The point where another track continues beyond the end of this one, or a point straight ahead */
function findNeighbour({ tracks, track, end, next }: { tracks: Track[]; track: Track; end: Point2; next: Point2 }): Point2 {
  const back = direction(end, next)
  const ways = tracks.filter((other) => other !== track && other.kind === track.kind).flatMap(({ points }) => {
    const at = points.findIndex((point) => isSame(point, end))
    return at < 0 ? [] : [points[at - 1], points[at + 1]].filter((point) => point !== undefined)
  }).map((point): Way => ({ point, dir: direction(end, point) })).filter(({ dir }) => dot(dir, back) < -straightness)
  if (!ways.length) return [2 * end[0] - next[0], 2 * end[1] - next[1]]
  return ways.reduce((best, way) => (dot(way.dir, back) < dot(best.dir, back) ? way : best)).point
}

/** Curve between two points that also heads for the points before and after them */
function roundPiece({ before, from, to, after }: { before: Point2; from: Point2; to: Point2; after: Point2 }) {
  return curvePiece({ from, to, start: headingAt({ before, at: from, after: to }), end: headingAt({ before: from, at: to, after }) })
}

/** Points after the first of a curve with the given directions at its ends */
function curvePiece({ from, to, start, end }: { from: Point2; to: Point2; start: Point2; end: Point2 }) {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  const count = Math.ceil(length / pieceLength)
  return Array.from({ length: count }, (_, k): Point2 => {
    if (k === count - 1) return to
    const t = (k + 1) / count
    const s = 1 - t
    const [a, b, c, d] = [s * s * (1 + 2 * t), t * t * (1 + 2 * s), s * s * t * length, -t * t * s * length]
    return [a * from[0] + b * to[0] + c * start[0] + d * end[0], a * from[1] + b * to[1] + c * start[1] + d * end[1]]
  })
}

/** Direction of the curve at a point; the nearer neighbour counts more */
function headingAt({ before, at, after }: { before: Point2; at: Point2; after: Point2 }) {
  const [a, b] = [direction(before, at), direction(at, after)]
  const [reachA, reachB] = [Math.hypot(at[0] - before[0], at[1] - before[1]), Math.hypot(after[0] - at[0], after[1] - at[1])]
  return direction([0, 0], [a[0] * reachB + b[0] * reachA, a[1] * reachB + b[1] * reachA])
}

function direction(from: Point2, to: Point2): Point2 {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  return [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
}

function distance(a: Point2, b: Point2) {
  return Math.hypot(a[0] - b[0], a[1] - b[1])
}

function dot(a: Point2, b: Point2) {
  return a[0] * b[0] + a[1] * b[1]
}

function isSame(a: Point2, b: Point2) {
  return a[0] === b[0] && a[1] === b[1]
}
