import type { TramRoutes } from '../trams/moves/route-list'
import type { Point2 } from '../world/area'

/** Pieces that only one place has, all by hand; src/index.ts in the folder of a place exports them. What is left out does not exist there */
export interface PlaceParts {
  trams?: TramRoutes
  /** Tram slabs: weeds and wear begin east of west, concrete is smooth east and south of the two others, and large slabs lie along the platform */
  tramBed?: { west: number; smoothWest: number; smoothNorth: number; platform: { north: number; south: number } }
  /** A path with dark cross stripes between straight edgings: its line and the degrees by which the stripes are turned */
  boulevard?: { line: [Point2, Point2, Point2]; turn: number }
  /** Houses with parts of their own, by their numbers on the map and the numbers of their walls */
  houses?: {
    tramPavilion?: number
    cinema?: { id: number; frontEdge: number; sideEdge: number; sideWall: string }
    shed?: { id: number; gateEdge: number; doorEdge: number }
  }
  /** Yards that were built from photos with all their lamps, so none is guessed there */
  surveyedYards?: Point2[][]
  /** Kiosks west of this have the second shop sign */
  secondShopWestOf?: number
}
