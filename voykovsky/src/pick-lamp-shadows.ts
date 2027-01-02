import { localItems } from './storage/place-items'

/** Shadows of the street lamps: none, of the nearest few, or of all that matter around the walker */
export const lampShadowSteps = ['off', 'near', 'all'] as const
export type LampShadowStep = (typeof lampShadowSteps)[number]

const key = 'lamp-shadows'

/** The step chosen in the settings panel, if any */
export function readLampShadows() {
  return lampShadowSteps.find((step) => step === localItems.getItem(key))
}

export function keepLampShadows(step: LampShadowStep) {
  localItems.setItem(key, step)
}
