import type { TreeKind } from '../trees/plan-forest'
import type { Area, Point2 } from '../world/area'
import { CarTraces } from './car-traces'
import { findGoneSpots } from './find-gone-spots'
import type { Ledge } from './find-ledges'
import { listCarSpots } from './list-car-spots'
import { listPosts } from './list-posts'
import { listThinTops } from './list-thin-tops'
import { listTrunks } from './list-trunks'
import { planCarHeaps } from './plan-car-heaps'
import { planCarSnow, type CarGroup } from './plan-car-snow'
import { planCarTracks } from './plan-car-tracks'
import { planDoorSteps } from './plan-door-steps'
import { planEavesSnow } from './plan-eaves-snow'
import { planGroundDrifts } from './plan-ground-drifts'
import type { SnowPlan } from './snow-sheet'
import type { Trunk } from './trunk'

/** Snow in heaps and sheets, thin tops that carry some as well, where cars have left their traces in it, and the trunks and lamp posts around which the wind shapes it */
export interface PlannedSnow { plans: SnowPlan[]; tops: Ledge[]; traces: CarTraces; trunks: Trunk[] }

/** All snow in heaps and sheets: on cars and beside them, along kerbs, walls and fences; around trunks it is shaped with the ground, see bank-trunks.ts */
export function planSnow({ area, cars: { shapes, footprints }, trees }: { area: Area; cars: { shapes: CarGroup[]; footprints: Point2[][] }; trees: TreeKind[] }): PlannedSnow {
  const parked = listCarSpots(shapes)
  const spots = [...parked, ...findGoneSpots(parked)]
  const traces = new CarTraces(spots)
  const plans = [
    ...planGroundDrifts({ area, footprints }),
    ...planCarSnow(shapes),
    ...planCarHeaps({ area, spots, traces }),
    ...planCarTracks({ area, spots, traces }),
    ...planDoorSteps({ area, spots }),
    ...planEavesSnow(area),
  ]
  return { plans, tops: listThinTops(area), traces, trunks: [...listTrunks(trees), ...listPosts(area)] }
}
