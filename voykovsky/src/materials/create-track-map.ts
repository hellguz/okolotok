import { DataTexture, FloatType, NearestFilter, RGBAFormat, RGIntegerFormat, UnsignedIntType } from 'three/webgpu'
import type { Area, Point2 } from '../world/area'
import { smoothTracks } from '../world/smooth-tracks'

/** Lets the shaders find the nearest tram tracks: points holds x, z, heading and metres along the track; each texel of cells holds the numbers of the points where the nearest pieces of up to three tracks start, 0 for none */
export interface TrackMap { points: DataTexture; cells: DataTexture; west: number; north: number }

interface Near { distance: number; index: number; track: number }

export const trackMapLayout = { cell: 0.5, width: 1024 }
/** The bed never reaches further from the middle of a track */
const reach = 6
/** Pieces of one track this many numbers apart are two sides of a loop */
const loopPieces = 14

const origin: Point2 = [0, 0]

/** isOnDeck for the tracks on bridges instead of those on the ground, so that what lies below a bridge knows nothing of them */
export function createTrackMap({ tracks, isOnDeck = false }: { tracks: Area['tracks']; isOnDeck?: boolean }): TrackMap {
  const { cell, width } = trackMapLayout
  const lines = smoothTracks(tracks).filter(({ kind, onDeck }) => kind === 'tram' && (onDeck > 0) === isOnDeck).map(({ points }) => points)
  // without tracks a small empty map is left
  const spots = lines.length > 0 ? lines.flat() : [origin]
  const [west, north, east, south] = [Math.min, Math.max].flatMap((pick, side) => [0, 1].map((axis) => spots.reduce((edge, point) => pick(edge, point[axis]), side ? -Infinity : Infinity) + (side ? reach : -reach)))
  const [columns, rows] = [Math.ceil((east - west) / cell), Math.ceil((south - north) / cell)]
  const nearest: (Near[] | undefined)[] = Array.from({ length: columns * rows })
  // number 0 stands for no track and lies far along, so that no track seems to run on from it
  const values = [0, 0, 0, 1e6]
  for (const [track, line] of lines.entries()) {
    let along = 0
    for (const [i, at] of line.entries()) {
      const [from, to] = [line[Math.max(i - 1, 0)], line[Math.min(i + 1, line.length - 1)]]
      const index = values.length / 4
      values.push(at[0], at[1], Math.atan2(to[1] - from[1], to[0] - from[0]), along)
      if (i === line.length - 1) continue
      along += Math.hypot(line[i + 1][0] - at[0], line[i + 1][1] - at[1])
      const [left, right] = [Math.min(at[0], line[i + 1][0]), Math.max(at[0], line[i + 1][0])].map((x, side) => Math.floor((x - west + (side ? reach : -reach)) / cell))
      const [top, bottom] = [Math.min(at[1], line[i + 1][1]), Math.max(at[1], line[i + 1][1])].map((z, side) => Math.floor((z - north + (side ? reach : -reach)) / cell))
      for (let row = Math.max(top, 0); row <= Math.min(bottom, rows - 1); row++) {
        for (let column = Math.max(left, 0); column <= Math.min(right, columns - 1); column++) {
          const distance = distanceTo({ point: [west + (column + 0.5) * cell, north + (row + 0.5) * cell], from: at, to: line[i + 1] })
          if (distance < reach) keepNearest(nearest[row * columns + column] ??= [], { distance, index, track })
        }
      }
    }
  }
  const numbers = new Uint32Array(nearest.length * 2)
  for (const [i, near] of nearest.entries()) {
    if (!near) continue
    numbers[i * 2] = near[0].index + (near[1]?.index ?? 0) * 65536
    numbers[i * 2 + 1] = near[2]?.index ?? 0
  }
  const cells = new DataTexture(numbers, columns, rows, RGIntegerFormat, UnsignedIntType)
  const packed = new Float32Array(Math.ceil(values.length / 4 / width) * width * 4)
  packed.set(values)
  const points = new DataTexture(packed, width, packed.length / 4 / width, RGBAFormat, FloatType)
  for (const map of [cells, points]) {
    map.minFilter = NearestFilter
    map.magFilter = NearestFilter
    map.needsUpdate = true
  }
  return { points, cells, west, north }
}

/** Keep the three nearest tracks, as many as meet around a switch, or sides of a loop, each with its nearest piece */
function keepNearest(list: Near[], near: Near) {
  const same = list.findIndex(({ track, index }) => track === near.track && Math.abs(index - near.index) < loopPieces)
  if (same >= 0 && list[same].distance <= near.distance) return
  if (same >= 0) list.splice(same, 1)
  list.push(near)
  list.sort((a, b) => a.distance - b.distance)
  list.length = Math.min(list.length, 3)
}

function distanceTo({ point, from, to }: { point: Point2; from: Point2; to: Point2 }) {
  const [x, z] = [to[0] - from[0], to[1] - from[1]]
  const t = Math.min(Math.max(((point[0] - from[0]) * x + (point[1] - from[1]) * z) / (x * x + z * z), 0), 1)
  return Math.hypot(point[0] - from[0] - x * t, point[1] - from[1] - z * t)
}
