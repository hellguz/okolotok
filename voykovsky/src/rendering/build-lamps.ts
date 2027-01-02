import { Color } from 'three/webgpu'
import { config } from '../config'
import type { Area } from '../world/area'
import type { Entrance } from '../world/facade-job'
import { planLamps, type LampPlan } from './plan-lamps'

/** An entrance without any classes, as a worker takes it; the colour is [red, green, blue] in the numbers three.js works with */
type PlainEntrance = Omit<Entrance, 'colour' | 'canopy'> & { colour: number[] }

/** All that the light of the lamps depends on, for a worker, which only knows the config as it is written */
export interface LampInput { area: Area; entrances: PlainEntrance[]; settings: ReturnType<typeof pickSettings> }

/** The lamps with the settings of the page they are for */
export function buildLamps({ area, entrances, settings }: LampInput): LampPlan {
  for (const [section, values] of Object.entries(settings)) Object.assign(Reflect.get(config, section), values)
  return planLamps({ area, entrances: entrances.map(({ colour, ...entrance }) => ({ ...entrance, colour: new Color().fromArray(colour) })) })
}

/** What buildLamps needs, with the settings as they are now */
export function describeLamps({ area, entrances }: { area: Area; entrances: Entrance[] }): LampInput {
  return { area, entrances: config.lamps.entrancesShine ? entrances.map(({ x, y, z, height, colour }) => ({ x, y, z, height, colour: colour.toArray() })) : [], settings: pickSettings() }
}

/** Parts of the config that planLamps and the files below it read */
function pickSettings() {
  const { lamps, lampShadows: { glass, glassSpread } } = config
  return { lamps, lampShadows: { glass, glassSpread } }
}
