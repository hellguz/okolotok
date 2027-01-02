import type { WeatherScene } from './weather-scene'

const winter = { month: 1, day: 20, hour: 12 }
const snowed = '72,-8,0.45,2'

/** Short lessons on how the order of the weather counts: what came before as text, see read-spells.ts, and the weather since then. Whole moods with their time of day are in weather-scenes.ts */
export const weatherExamples: Record<string, WeatherScene> = {
  'snow, rain, snow': { ...winter, spells: `${snowed}_6,2,0.45,2`, weather: 'snowfall', temperature: -5, days: 1 },
  'snow, thaw, hard frost': { ...winter, spells: `${snowed}_48,2`, weather: 'clear', temperature: -15, days: 2 },
  'snow, sun for a week': { ...winter, spells: snowed, weather: 'clear', temperature: -5, days: 7 },
}
