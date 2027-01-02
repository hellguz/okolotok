import { config } from '../config'
import { hasStartPlace } from '../player/has-start-place'
import { findSceneSettings } from '../weather/find-scene-settings'
import type { WeatherScene } from '../weather/weather-scene'
import { weatherScenes } from '../weather/weather-scenes'
import type { EnvironmentSettings } from './environment'
import { readDateParams } from './read-date-params'

/** What the page opens with: the scene of config.start for visits that begin at its place and whose address names nothing about date, hour or weather, otherwise what the address names */
export function findStartSettings(params: URLSearchParams): Partial<EnvironmentSettings> {
  const { byHand, ...named } = readDateParams(params)
  if (!hasStartPlace(params) || Object.keys(named).length > 0) return { ...named, byHand }
  const found = Object.entries<WeatherScene>(weatherScenes).find(([name]) => name === config.start.scene)
  if (!found) throw new Error(`There is no scene ${config.start.scene} to start with`)
  return findSceneSettings(found[1])
}
