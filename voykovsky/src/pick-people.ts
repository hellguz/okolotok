import { MathUtils } from 'three/webgpu'
import { localItems } from './storage/place-items'

/** Whether anybody walks through the area, and their number against the usual one for the hour and the weather */
export interface ChosenPeople { isOn: boolean; share: number }

/** Smallest and largest share in the settings panel, and its steps */
export const peopleRange = { from: 0.25, to: 1.5, step: 0.05 }

const keys = { isOn: 'people', share: 'peopleShare' }

/** What was chosen in the settings panel, or the usual number of people */
export function readPeople(): ChosenPeople {
  const share = Number(localItems.getItem(keys.share) ?? 1)
  return { isOn: localItems.getItem(keys.isOn) !== 'off', share: Number.isFinite(share) ? MathUtils.clamp(share, peopleRange.from, peopleRange.to) : 1 }
}

export function keepPeople({ isOn, share }: ChosenPeople) {
  localItems.setItem(keys.isOn, isOn ? 'on' : 'off')
  localItems.setItem(keys.share, String(share))
}
