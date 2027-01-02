import type { Area } from '../world/area'
import { areaSize } from './area-size'

/** Maps, networks and settings only fit an area of the size in place.json */
export function checkArea({ halfX, halfZ }: Area) {
  if (halfX !== areaSize.halfX || halfZ !== areaSize.halfZ) throw new Error(`area.json is ${halfX} x ${halfZ} m to each side, place.json says ${areaSize.halfX} x ${areaSize.halfZ}`)
}
