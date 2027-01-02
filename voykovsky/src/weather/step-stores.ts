import { MathUtils } from 'three/webgpu'
import { mostFlood } from './most-flood'
import type { WeatherMoment } from './weather-moment'

const { lerp } = MathUtils
/** Seconds of fast motion in which everything on the ground changes to what the past makes of it */
const pace = 26
/** Dirt with which every place that can be dirty is */
const mostGrime = 1.6
const values = ['branchLimit', 'bank', 'slush', 'snowAge', 'crust', 'freshSnow', 'density', 'wetness', 'puddles', 'flood', 'ice', 'iceThickness', 'mud', 'soil', 'wetDays', 'calmDays', 'grime', 'avenueClear', 'streetClear'] as const

/** Moves what lies and stands on the ground towards the end of the plan; what was set by hand holds at once */
export function stepStores(moment: WeatherMoment) {
  const { state, plan, stores, from } = moment
  const { end, byHand } = plan
  if (moment.progress < 1) {
    moment.progress = Math.min(moment.progress + moment.seconds / pace, 1)
    for (const name of values) stores[name] = lerp(from[name], end[name], moment.progress)
    mix({ into: stores.depths, from: from.depths, to: end.depths, share: moment.progress })
    mix({ into: stores.slid, from: from.slid, to: end.slid, share: moment.progress })
  }
  state.snow = byHand.snow === 'automatic' ? stores.depths.openGround : byHand.snow
  state.snowAge = stores.snowAge
  // the slider holds at once
  state.snowGrime = Math.min(stores.grime * plan.snowDirt, mostGrime)
  state.snowDirt = Math.min(plan.snowDirt, 1)
  state.crust = stores.crust
  state.iceThickness = stores.iceThickness
  state.wetness = stores.wetness
  state.slush = byHand.slush === 'automatic' ? stores.slush : byHand.slush
  state.ice = byHand.ice === 'automatic' ? stores.ice : byHand.ice
  state.mud = byHand.mud === 'automatic' ? stores.mud : byHand.mud
  const { water } = byHand
  state.puddles = water === 'automatic' ? stores.puddles : Math.min(water * 2, 1)
  state.flood = water === 'automatic' ? stores.flood : Math.max(water * 2 - 1, 0) * mostFlood
}

function mix({ into, from, to, share }: { into: Record<string, number>; from: Record<string, number>; to: Record<string, number>; share: number }) {
  for (const name in into) into[name] = lerp(from[name], to[name], share)
}
