import { MathUtils } from 'three/webgpu'
import { localItems } from './storage/place-items'

/** Whether cars drive through the area, and their number against the usual one for the hour and the weather */
export interface ChosenTraffic { isOn: boolean; density: number }

/** Smallest and largest share in the settings panel, and its steps */
export const trafficRange = { from: 0.25, to: 1.5, step: 0.05 }

const keys = { isOn: 'traffic', density: 'trafficDensity' }

/** What was chosen in the settings panel, if anything; else the config counts, which differs between phones and computers */
export function readTraffic(): Partial<ChosenTraffic> {
  const [isOn, stored] = [localItems.getItem(keys.isOn), localItems.getItem(keys.density)]
  const density = Number(stored)
  return { ...(isOn !== null && { isOn: isOn !== 'off' }), ...(stored !== null && Number.isFinite(density) && { density: MathUtils.clamp(density, trafficRange.from, trafficRange.to) }) }
}

export function keepTraffic({ isOn, density }: ChosenTraffic) {
  localItems.setItem(keys.isOn, isOn ? 'on' : 'off')
  localItems.setItem(keys.density, String(density))
}
