import { findWeather } from './find-weather'
import { automaticWeather } from './weather-by-hand'
import type { WeatherScene } from './weather-scene'

/** Settings that show a scene; they also take back what was set by hand before and would spoil it */
export function findSceneSettings(scene: WeatherScene) {
  return { manualSun: false, leaves: 'by date', lamps: 'automatic', days: 'automatic' as const, spells: '', warmth: 'automatic' as const, byHand: '', ...automaticWeather, ...findWeather(scene.weather, scene.precipitation).clouds, ...scene }
}
