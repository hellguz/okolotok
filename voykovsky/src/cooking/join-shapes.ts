import type { MapCell } from '../culling/sort-into-cells'
import type { CornerList, TownShape } from '../culling/town-shape'
import type { LightPart } from './lighten-shape'

/** One shape of several pieces, each of which is a cell of its own with its number as the key */
export function joinShapes({ parts, tops }: { parts: { key: number; part: LightPart }[]; tops: Float32Array }): TownShape {
  const index = new Uint32Array(parts.reduce((sum, { part }) => sum + part.index.length, 0))
  const cells: MapCell[] = []
  let [start, corners] = [0, 0]
  for (const { key, part } of parts) {
    const { array } = part.lists.position
    for (let i = 0; i < part.index.length; i++) index[start + i] = part.index[i] + corners
    cells.push({ key, ...measure(array), nearStart: start, nearEnd: start + part.index.length, farStart: 0, farEnd: 0, remoteStart: 0, remoteEnd: 0 })
    start += part.index.length
    corners += array.length / 3
  }
  const names = Object.keys(parts[0].part.lists)
  const lists = Object.fromEntries(names.map((name): [string, CornerList] => [name, joinLists(parts.map(({ part }) => part.lists[name]))]))
  return { lists, index, cells, nearCount: index.length, farCount: 0, hasFar: false, hasRemote: false, tops }
}

function joinLists(lists: CornerList[]): CornerList {
  const length = lists.reduce((sum, { array }) => sum + array.length, 0)
  const array = lists[0].array instanceof Float32Array ? new Float32Array(length) : lists[0].array instanceof Int8Array ? new Int8Array(length) : new Uint8Array(length)
  let at = 0
  for (const list of lists) {
    array.set(list.array, at)
    at += list.array.length
  }
  return { ...lists[0], array }
}

function measure(places: ArrayLike<number>) {
  const box = { west: Infinity, east: -Infinity, bottom: Infinity, top: -Infinity, north: Infinity, south: -Infinity }
  for (let i = 0; i < places.length; i += 3) {
    box.west = Math.min(box.west, places[i])
    box.east = Math.max(box.east, places[i])
    box.bottom = Math.min(box.bottom, places[i + 1])
    box.top = Math.max(box.top, places[i + 1])
    box.north = Math.min(box.north, places[i + 2])
    box.south = Math.max(box.south, places[i + 2])
  }
  return box
}
