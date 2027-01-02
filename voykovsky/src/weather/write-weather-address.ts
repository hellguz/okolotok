import type { EnvironmentSettings } from '../environment/environment'
import { amountSliders } from './weather-amounts'
import { weatherSliders } from './weather-by-hand'

/** Date and weather for the address of the page, as read-date-params.ts reads them; the same address shows the same state */
export function writeWeatherAddress(settings: EnvironmentSettings) {
  const { month, day, hour, leaves, weather, days, spells, warmth, byHand, cloudCover, cloudDensity } = settings
  const params = new URLSearchParams({ date: `${month}-${day}`, hour: write(hour), weather, cloudCover: write(cloudCover), cloudDensity: write(cloudDensity), byHand: byHand || 'none' })
  if (warmth !== 'automatic') params.set('warmth', write(warmth))
  if (leaves !== 'by date') params.set('leaves', leaves)
  if (days !== 'automatic') params.set('days', write(days))
  if (spells !== '') params.set('spells', spells)
  for (const { name } of weatherSliders) {
    const value = settings[name]
    if (value !== 'automatic') params.set(name, write(value))
  }
  for (const { name } of amountSliders) if (settings[name] !== 1) params.set(name, write(settings[name]))
  return params
}

function write(value: number) {
  return String(Math.round(value * 1e6) / 1e6)
}
