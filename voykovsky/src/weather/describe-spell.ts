import { findSnowShare } from './find-snow-share'
import type { Spell } from './spell'

/** A spell in a few words, such as: snow 3 days, -8° */
export function describeSpell({ hours, temperature, precipitation, openSky, snow, puddles }: Spell) {
  if (hours === 0) return snow > 0 ? `snow ${Math.round(snow * 100)} cm from before` : puddles > 0 ? 'puddles from before' : 'nothing yet'
  const share = findSnowShare(temperature)
  const falling = share === 1 ? 'snow' : share === 0 ? 'rain' : 'sleet'
  const heavy = precipitation > 0.7 ? 'heavy ' : precipitation < 0.2 ? 'light ' : ''
  const name = precipitation > 0 ? heavy + falling : openSky > 0.5 ? 'clear' : 'cloudy'
  return `${name} ${describeHours(hours)}, ${Math.round(temperature)}°`
}

function describeHours(hours: number) {
  const [count, unit] = hours < 24 ? [Math.round(hours), 'hour'] : [Math.round(hours / 2.4) / 10, 'day']
  return `${count} ${unit}${count === 1 ? '' : 's'}`
}
