import type { Area, Point2 } from '../../world/area'
import { groundHeight } from '../../world/ground-height'
import { smoothTracks } from '../../world/smooth-tracks'
import { outerTracks, routePaths, type PathName } from './route-list'
import { traceTracks, type TrackSpot } from './trace-tracks'
import { createWay } from './create-way'
import type { Way } from './track-path'

/** Beyond the edge no rails are drawn, only roads this far above the ground */
const roadHeight = 0.08
const wireHeight = 5.8
const pieceLength = 2
/** How often points outside move towards their neighbours, which rounds the corners of the map */
const evenings = 6

/** The ways of all lines, from out of sight to out of sight */
export function createWays(area: Area): Map<PathName, Way> {
  const tracks = smoothTracks(area.tracks)
  const ways = new Map<PathName, Way>()
  for (const [name, { from, stops, to }] of Object.entries(routePaths)) {
    const { into } = outerTracks[from]
    const { away } = outerTracks[to]
    const inner = traceTracks({ area, tracks, places: [into[into.length - 1], ...stops.map(({ at }) => at), away[0]] })
    ways.set(name, createWay([...describeOutside({ area, points: into }).slice(0, -1), ...inner, ...describeOutside({ area, points: away }).slice(1)]))
  }
  return ways
}

function describeOutside({ area, points }: { area: Area; points: Point2[] }): TrackSpot[] {
  let line = points.flatMap((point, i): Point2[] => {
    if (i === 0) return [point]
    const [x, z] = points[i - 1]
    const count = Math.ceil(Math.hypot(point[0] - x, point[1] - z) / pieceLength)
    return Array.from({ length: count }, (_, k): Point2 => [x + ((point[0] - x) * (k + 1)) / count, z + ((point[1] - z) * (k + 1)) / count])
  })
  for (let pass = 0; pass < evenings; pass++) line = line.map((point, i): Point2 => (i === 0 || i === line.length - 1 ? point : [(line[i - 1][0] + 2 * point[0] + line[i + 1][0]) / 4, (line[i - 1][1] + 2 * point[1] + line[i + 1][1]) / 4]))
  return line.map(([x, z]) => {
    const height = groundHeight({ area, x, z }) + roadHeight
    return { x, z, left: height, right: height, wire: height + wireHeight }
  })
}
