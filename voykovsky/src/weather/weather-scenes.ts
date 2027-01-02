import type { WeatherScene } from './weather-scene'

/** Ready moods to choose from, in the order in which the panel shows them; each one is only a moment, its weather and what came before (see read-spells.ts). A new one also needs its name in ui/panel/texts.ts and a picture from scripts/take-scene-pictures.mjs */
export const weatherScenes = {
  'frosty-morning': { month: 1, day: 20, hour: 10.5, weather: 'clear', temperature: -14, wind: 1, cloudCover: 0.08, days: 0.5, spells: '36,-8,0.5,1.5' },
  'deep-snow': { month: 2, day: 8, hour: 14, weather: 'clear', temperature: -9, wind: 1, days: 0.3, spells: '240,-6,0.33,2' },
  'night-snowfall': { month: 12, day: 28, hour: 20, weather: 'snowfall', temperature: -4, precipitation: 0.85, wind: 1, days: 0.5, spells: '36,-5,0.45,2' },
  'blizzard': { month: 2, day: 10, hour: 14, weather: 'blizzard', temperature: -10, wind: 13, days: 1 },
  'blue-hour': { month: 1, day: 25, hour: 16.9, weather: 'clear', temperature: -12, wind: 1, days: 1, spells: '48,-8,0.45,2' },
  'thaw': { month: 3, day: 12, hour: 14, weather: 'thaw', temperature: 3, precipitation: 0.1, days: 1.5, spells: '96,-6,0.45,2' },
  'icy-puddles': { month: 2, day: 20, hour: 9.4, weather: 'clear', temperature: -3, wind: 1, days: 0.3, spells: '120,-6,0.35,2_30,4,0.1,2_6,-3,0.9,1' },
  'last-snow': { month: 3, day: 27, hour: 13, weather: 'clear', temperature: 6, cloudCover: 0.75, days: 2, spells: '144,-4,0.75,2_48,4,0.2,3_144,-4,0.75,2_142,8,0.3,3' },
  'black-ice': { month: 11, day: 25, hour: 10, weather: 'clear', temperature: -8, days: 0.5, spells: '12,3,0.45,3' },
  'spring': { month: 5, day: 6, hour: 11, weather: 'clear', temperature: 17, days: 4 },
  'summer-noon': { month: 7, day: 5, hour: 13, weather: 'clear', temperature: 27, days: 5 },
  'summer-night': { month: 6, day: 22, hour: 22.6, weather: 'clear', temperature: 17, cloudCover: 0.12, days: 3 },
  'downpour': { month: 7, day: 15, hour: 16, weather: 'downpour', days: 0.5, spells: '24,17,1,6' },
  'after-rain': { month: 8, day: 5, hour: 20, weather: 'after rain', days: 0.04, spells: '6,17,0.8,4' },
  'misty-dawn': { month: 9, day: 5, hour: 6.7, weather: 'fog', cloudCover: 0.2, days: 0.4 },
  'golden-autumn': { month: 10, day: 12, hour: 16.5, weather: 'clear', temperature: 9, days: 3 },
  'rainy-night': { month: 10, day: 25, hour: 20, weather: 'rain', days: 0.5 },
} satisfies Record<string, WeatherScene>
