import type { EnvironmentSettings } from '../environment/environment'
import { changeCauses } from './change-causes'
import { findAutomaticSettings } from './find-automatic-settings'
import { listByHand } from './list-by-hand'

/** Settings for another date with its automatic weather. A kind of weather picked by hand stays, and comes over what the year has left on the ground by then */
export function moveDate({ settings, month, day }: { settings: EnvironmentSettings; month: number; day: number }): EnvironmentSettings {
  const next = findAutomaticSettings({ ...settings, month, day })
  const names = listByHand(settings)
  if (!names.includes('kind') || settings.weather === 'automatic') return next
  const { cloudCover, cloudDensity } = settings
  const causes = { kind: settings.weather, ...(names.includes('cloudCover') && { cloudCover }), ...(names.includes('cloudDensity') && { cloudDensity }) }
  return changeCauses({ settings: next, causes, hasPassed: false })
}
