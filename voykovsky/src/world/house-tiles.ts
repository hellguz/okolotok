import type { Box } from '../culling/sort-into-cells'
import type { Area, Point2 } from './area'
import type { HouseChoice, HouseShapes } from './build-houses'

/** Metres of the squares whose houses come and go together */
const tileSize = 60

/** Numbers of one layer in one tile, by which the page sets aside its room */
export interface TileSize { corners: number; triangles: number; hasFar: boolean }

/** Houses whose middle lies in one square of the map, the box around them, and how much each layer with pages takes */
export interface HouseTile { only: HouseChoice; box: Box; sizes: Record<string, TileSize> }

/** The houses as scripts/cook-houses.mjs leaves them in a build: the layers in pages are light ones for the distance, with one cell per tile whose key is its place in tiles; all others are whole */
export interface CookedHouses { shapes: HouseShapes; paged: string[]; tiles: HouseTile[] }

/** Sorts the houses of a place into tiles; each belongs to one alone, however far it reaches */
export function listTiles(area: Area): HouseChoice[] {
  const tiles = new Map<string, HouseChoice>()
  for (const [index, { rings }] of area.buildings.entries()) findTile({ tiles, points: rings[0].points }).buildings.push(index)
  for (const [index, { origin, right, out, fronts }] of (area.landmarks ?? []).entries()) {
    const points = fronts.flatMap(({ line }) => line).map(([x, y]): Point2 => [origin[0] + right[0] * x + out[0] * y, origin[1] + right[1] * x + out[1] * y])
    findTile({ tiles, points }).landmarks.push(index)
  }
  return [...tiles.values()]
}

function findTile({ tiles, points }: { tiles: Map<string, HouseChoice>; points: Point2[] }) {
  const key = [0, 1].map((axis) => {
    const along = points.map((point) => point[axis])
    return Math.floor((Math.min(...along) + Math.max(...along)) / 2 / tileSize)
  }).join()
  const tile = tiles.get(key) ?? { buildings: [], landmarks: [] }
  tiles.set(key, tile)
  return tile
}
