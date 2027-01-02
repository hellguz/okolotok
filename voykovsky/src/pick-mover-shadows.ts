import { localItems } from './storage/place-items'

/** Shadows of moving things from the sun */
export const moverShadowSteps = ['off', 'on'] as const
export type MoverShadowStep = (typeof moverShadowSteps)[number]

const key = 'mover-shadows'

/** The step chosen in the settings panel, if any */
export function readMoverShadows() {
  return moverShadowSteps.find((step) => step === localItems.getItem(key))
}

export function keepMoverShadows(step: MoverShadowStep) {
  localItems.setItem(key, step)
}
