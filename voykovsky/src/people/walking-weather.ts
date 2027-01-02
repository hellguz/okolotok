/** What people notice of date and weather, in plain numbers; read-walking-weather.ts makes it from the weather of the app */
export interface WalkingWeather {
  /** Moscow time, 0 to 24 */
  hour: number
  isWeekend: boolean
  /** Degrees Celsius */
  temperature: number
  /** Metres per second */
  wind: number
  /** Shares of the heaviest, 0 to 1 */
  rain: number
  snowfall: number
  /** Share of standing water and wet ground that is frozen, 0 to 1 */
  ice: number
  puddles: number
  /** Metres of water above full hollows */
  flood: number
  /** Metres of snow on cleared ways, on trodden ones, where wheels run and where nobody walks */
  clearedSnow: number
  troddenSnow: number
  drivenSnow: number
  openSnow: number
}
