import type { Area, Building, Point2 } from '../world/area'

/** One straight piece of the outside of a house; the house lies to its right */
export interface Wall { from: Point2; to: Point2; building: Building; isWarm: boolean }

/** Walls that snow can lie against. Garages and other small buildings are taken as unheated */
export function listWalls(area: Area): Wall[] {
  const replaced = new Set(area.street.replaced)
  return area.buildings.filter((_, index) => !replaced.has(index)).flatMap((building) => building.rings.flatMap(({ points, party }) => points.flatMap((from, i) => (party[i] > 0 ? [] : [{ from, to: points[(i + 1) % points.length], building, isWarm: building.style !== 'small' }]))))
}
