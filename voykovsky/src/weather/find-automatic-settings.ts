import type { EnvironmentSettings } from '../environment/environment'
import { keepByHand } from './keep-by-hand'

/** Settings for the weather of the year at their date and hour; what was set by hand stays */
export function findAutomaticSettings(settings: EnvironmentSettings): EnvironmentSettings {
  return keepByHand({ ...settings, weather: 'automatic', warmth: 'automatic', spells: '' })
}
