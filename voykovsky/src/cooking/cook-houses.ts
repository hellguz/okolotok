import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js'
import type { Box } from '../culling/sort-into-cells'
import type { TownShape } from '../culling/town-shape'
import { topSize } from '../weather/find-narrow-tops'
import { buildHouses, buildSomeHouses, planHouses, type HousesInput } from '../world/build-houses'
import { listTiles, type CookedHouses, type HouseTile } from '../world/house-tiles'
import type { ShadowSquares } from '../world/plan-house-shadows'
import { joinShapes } from './join-shapes'
import { roundPlaces } from './round-places'
import { lightenShape, type Coarseness, type LightPart } from './lighten-shape'

/** Megabytes from which a layer comes in pages; lighter ones are whole everywhere */
const worthPages = 8
/** What a picture shows from the distance at which pages end: a phone has a dot for about 15 cm at 110 m. Frames are light lines on dark panes, which a window must not lose, so only the sides of their bars go */
const coarseness: Coarseness = { error: 0.2, slim: 0.12 }
const frameCoarseness: Coarseness = { error: 0.1, slim: 0.065 }
/** Metres across a window bar that is too narrow for snow which anybody would see */
const narrowBar = 0.045
/** Metres by which the far shadows may differ, about a dot of their picture */
const shadowError = 0.15

/** Works out ahead what a page would take seconds and a gigabyte for: light houses for the distance, and the lists by which it builds the full ones around the visitor, see world/house-pages.ts */
export async function cookHouses({ input, tell }: { input: HousesInput; tell: (text: string) => void }): Promise<CookedHouses> {
  await MeshoptSimplifier.ready
  const whole = buildHouses(input)
  const paged = whole.layers.filter(({ shape }) => countBytes(shape) > worthPages * 1e6 && !(shape.lists.color.array instanceof Float32Array)).map(({ name }) => name)
  const plan = planHouses(input)
  const light = new Map(paged.map((name): [string, { key: number; part: LightPart }[]] => [name, []]))
  const tiles: HouseTile[] = []
  for (const only of listTiles(input.area)) {
    const layers = buildSomeHouses({ input, plan, only, names: paged })
    if (layers.length === 0) continue
    for (const { name, shape } of layers) {
      const part = lightenShape({ shape: pickFar(shape), coarseness: name === 'frame' ? frameCoarseness : coarseness })
      if (part.index.length) light.get(name)?.push({ key: tiles.length, part })
    }
    const sizes = Object.fromEntries(layers.map(({ name, shape }) => [name, { corners: shape.lists.position.array.length / 3, triangles: shape.index.length / 3, hasFar: shape.hasFar }]))
    tiles.push({ only, box: findBox(layers.flatMap(({ shape }) => shape.cells)), sizes })
  }
  const layers = whole.layers.map(({ name, shape }) => {
    const parts = light.get(name)
    const tops = roundPlaces(name === 'frame' ? leaveOutBars(shape.tops) : shape.tops)
    const joined = parts?.length ? joinShapes({ parts, tops }) : { ...shape, tops, lists: { ...shape.lists, position: { ...shape.lists.position, array: roundPlaces(shape.lists.position.array) } } }
    tell(`${name}: ${toMegabytes(countBytes(shape))}${!parts ? '' : ` → ${toMegabytes(countBytes(joined))}, ${Math.round(joined.nearCount / 3000)} thousand triangles`}, tops ${toMegabytes(tops.byteLength)}`)
    return { name, shape: joined }
  })
  const shadows = whole.shadows && { close: roundSquares(whole.shadows.close), far: lightenSquares(whole.shadows.far) }
  tell(`far shadows: ${whole.shadows ? whole.shadows.far.index.length / 3 : 0} → ${shadows ? shadows.far.index.length / 3 : 0} triangles; ${tiles.length} tiles`)
  return { shapes: { ...whole, layers, shadows }, paged, tiles }
}

/** The version without fine parts, where there is one */
function pickFar(shape: TownShape): TownShape {
  return shape.hasFar ? { ...shape, index: shape.index.subarray(shape.nearCount, shape.nearCount + shape.farCount), nearCount: shape.farCount } : shape
}

function leaveOutBars(tops: Float32Array) {
  return Array.from({ length: tops.length / topSize }, (_, i) => tops.subarray(i * topSize, (i + 1) * topSize)).filter((top) => Math.min(measureSide(top, 0), measureSide(top, 3)) >= narrowBar).flatMap((top) => [...top])
}

function measureSide(top: Float32Array, from: number) {
  return Math.hypot(top[from + 3] - top[from], top[from + 4] - top[from + 1], top[from + 5] - top[from + 2])
}

function roundSquares(squares: ShadowSquares): ShadowSquares {
  return { ...squares, positions: roundPlaces(squares.positions) }
}

function countBytes({ lists, index }: TownShape) {
  return Object.values(lists).reduce((sum, { array }) => sum + array.byteLength, index.byteLength)
}

function toMegabytes(bytes: number) {
  return `${(bytes / 1e6).toFixed(1)} MB`
}

function findBox(boxes: Box[]): Box {
  return {
    west: Math.min(...boxes.map(({ west }) => west)), east: Math.max(...boxes.map(({ east }) => east)),
    bottom: Math.min(...boxes.map(({ bottom }) => bottom)), top: Math.max(...boxes.map(({ top }) => top)),
    north: Math.min(...boxes.map(({ north }) => north)), south: Math.max(...boxes.map(({ south }) => south)),
  }
}

/** Square by square, as each is drawn on its own */
function lightenSquares({ positions, index, cells }: ShadowSquares): ShadowSquares {
  const scale = MeshoptSimplifier.getScale(positions, 3)
  const parts = cells.map((cell) => MeshoptSimplifier.simplify(index.slice(cell.nearStart, cell.nearEnd), positions, 3, 0, shadowError / scale, ['Prune'])[0])
  const moved = new Map<number, number>()
  const kept: number[] = []
  const light = new Uint32Array(parts.reduce((sum, part) => sum + part.length, 0))
  let at = 0
  const squares = cells.map((cell, i) => {
    const nearStart = at
    for (const corner of parts[i]) {
      let own = moved.get(corner)
      if (own === undefined) {
        moved.set(corner, own = moved.size)
        kept.push(positions[corner * 3], positions[corner * 3 + 1], positions[corner * 3 + 2])
      }
      light[at++] = own
    }
    return { ...cell, nearStart, nearEnd: at }
  })
  return { positions: roundPlaces(kept), index: light, cells: squares }
}
