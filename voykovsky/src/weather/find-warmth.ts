import type { EnvironmentSettings } from '../environment/environment'
import { findNowTemperature } from './find-now-temperature'

/** Degrees that the temperature of now lies above the usual one of date and hour, so that it can follow the day from there */
export function findWarmth(settings: EnvironmentSettings) {
  const usual = findNowTemperature({ settings: { ...settings, temperature: 'automatic', warmth: 0 } })
  return Math.round((findNowTemperature({ settings }) - usual) * 100) / 100
}
