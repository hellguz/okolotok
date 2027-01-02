/** Share of what falls that is snow: all of it below -1 °C, none above 1 °C, sleet between (recipes/winter-and-weather.md) */
export function findSnowShare(temperature: number) {
  return Math.min(Math.max((1 - temperature) / 2, 0), 1)
}
