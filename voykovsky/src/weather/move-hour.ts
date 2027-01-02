import type { EnvironmentSettings } from '../environment/environment'
import { findAutomaticSettings } from './find-automatic-settings'
import { findWarmth } from './find-warmth'
import { listByHand } from './list-by-hand'

/** Settings for another hour of the same day: automatic weather is read anew, a scenario keeps its kind of weather while its temperature follows the hour */
export function moveHour({ settings, hour }: { settings: EnvironmentSettings; hour: number }): EnvironmentSettings {
  const next: EnvironmentSettings = { ...settings, hour, manualSun: false }
  if (settings.weather === 'automatic') return findAutomaticSettings(next)
  if (settings.temperature === 'automatic' || listByHand(settings).includes('temperature')) return next
  return { ...next, temperature: 'automatic', warmth: findWarmth(settings) }
}
