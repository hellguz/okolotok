/** What a kind of weather brings. The stores named here are those that lie about without anything falling; the others follow from the drivers */
export interface WeatherKind {
  /** Degrees added to the usual temperature of date and hour, and the range in which this weather happens at all */
  shift: number
  coldest: number
  warmest: number
  humidity: number
  wind: number
  windDirection: number
  /** Share of the heaviest rain or snowfall */
  precipitation: number
  /** Hours that it has lasted when nobody says how long */
  hours: number
  /** Metres of snow that lie there when it begins */
  snow: number
  wetness: number
  puddles: number
  haze: number
  mist: number
  cloudCover?: number
  cloudDensity?: number
}

/** Radians; the usual wind of Moscow comes from the west, snow a little more so */
const [west, snowy] = [0.588, 0.322]
const calm: WeatherKind = { shift: 0, coldest: -Infinity, warmest: Infinity, humidity: 0.5, wind: 2, windDirection: west, precipitation: 0, hours: 12, snow: 0, wetness: 0, puddles: 0, haze: 0, mist: 0 }

/** Weather to choose from. Clear has no clouds of its own here, because it leaves those of the settings alone */
export const weatherKinds: Record<string, WeatherKind> = {
  clear: calm,
  snow: { ...calm, shift: -2, warmest: -3, humidity: 0.7, windDirection: snowy, snow: 0.14, cloudCover: 0.2, cloudDensity: 0.25, haze: 0.0004 },
  snowfall: { ...calm, warmest: -2, coldest: -12, humidity: 0.9, wind: 1.5, windDirection: snowy, precipitation: 0.45, hours: 24, cloudCover: 0.95, cloudDensity: 0.5 },
  blizzard: { ...calm, shift: -1, warmest: -5, coldest: -15, humidity: 0.95, wind: 9, windDirection: snowy, precipitation: 1, hours: 24, cloudCover: 1, cloudDensity: 0.7 },
  thaw: { ...calm, shift: 5, coldest: 1.5, warmest: 3, humidity: 0.9, hours: 24, snow: 0.14, cloudCover: 0.9, cloudDensity: 0.45, haze: 0.0012 },
  drizzle: { ...calm, shift: -2, coldest: 2, humidity: 0.95, precipitation: 0.12, cloudCover: 0.95, cloudDensity: 0.45 },
  rain: { ...calm, shift: -3, coldest: 2, humidity: 0.95, wind: 3, precipitation: 0.45, cloudCover: 0.97, cloudDensity: 0.55 },
  downpour: { ...calm, shift: -3, coldest: 6, humidity: 1, wind: 6, precipitation: 1, hours: 3, cloudCover: 1, cloudDensity: 0.8 },
  'after rain': { ...calm, shift: -1, humidity: 0.85, hours: 1, wetness: 0.85, puddles: 0.6, cloudCover: 0.35, cloudDensity: 0.35 },
  mist: { ...calm, shift: -3, humidity: 1, wind: 0.5, wetness: 0.35, cloudCover: 0.3, cloudDensity: 0.25, haze: 0.0012, mist: 1 },
  fog: { ...calm, shift: -3, humidity: 1, wind: 0.5, wetness: 0.55, cloudCover: 0.95, cloudDensity: 0.45, haze: 0.011, mist: 0.6 },
}
