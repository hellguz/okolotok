import type { Weather } from '../../weather/weather'
import { weatherTiles } from './weather-tiles'

/** The picture that fits the weather of now */
export function findTile({ kind, values: { cloudCover } }: ReturnType<Weather['readCauses']>) {
  return weatherTiles.findLast((tile) => tile.kind === kind && (!tile.clouds || cloudCover.value >= 0.8))
}
