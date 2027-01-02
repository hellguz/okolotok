import type { Area } from './area'
import { findMeeting } from './find-meeting'
import { planFarRoads } from './plan-far-roads'

/** Whether a place lies where a road runs on past the end of the map (world/plan-far-roads.ts); spare is how far things reach around it */
export function isOnFarRoad({ area, x, z, spare = 0 }: { area: Area; x: number; z: number; spare?: number }) {
  return planFarRoads(area).some(({ guessed }) => guessed.some((straight) => findMeeting({ straight, x, z, radius: spare }) < straight.reach))
}
