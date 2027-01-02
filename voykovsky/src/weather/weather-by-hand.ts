/** A number set by hand, or automatic: follows date, hour and kind of weather */
export type ByHand = number | 'automatic'

/** What the sliders can take over, as settings of the environment, in the copied JSON and in the address of the page */
export interface WeatherByHand {
  /** Degrees Celsius */
  temperature: ByHand
  /** Metres per second */
  wind: ByHand
  /** Degrees clockwise from north that the wind comes from, as in a weather report */
  windDirection: ByHand
  /** Share of the heaviest rain or snowfall; the temperature decides which of them it is */
  precipitation: ByHand
  /** Metres */
  snow: ByHand
  slush: ByHand
  ice: ByHand
  frost: ByHand
  /** Up to 0.5 the hollows fill, from there on water stands above them, 1 is the most of WeatherState.flood */
  water: ByHand
  /** Loose soil in snow, slush and water */
  mud: ByHand
  /** Fallen leaves on the ground */
  litter: ByHand
  /** Poplar fluff */
  fluff: ByHand
  pollen: ByHand
}

export const automaticWeather: WeatherByHand = { temperature: 'automatic', wind: 'automatic', windDirection: 'automatic', precipitation: 'automatic', snow: 'automatic', slush: 'automatic', ice: 'automatic', frost: 'automatic', water: 'automatic', mud: 'automatic', litter: 'automatic', fluff: 'automatic', pollen: 'automatic' }

export const weatherSliders: { name: keyof WeatherByHand; label: string; from: number; to: number; step: number }[] = [
  { name: 'temperature', label: 'temperature °C', from: -30, to: 35, step: 0.5 },
  { name: 'wind', label: 'wind, m/s', from: 0, to: 20, step: 0.1 },
  { name: 'windDirection', label: 'wind from °', from: 0, to: 360, step: 1 },
  { name: 'precipitation', label: 'rain or snow', from: 0, to: 1, step: 0.01 },
  { name: 'snow', label: 'snow depth, m', from: 0, to: 2, step: 0.01 },
  { name: 'slush', label: 'slush', from: 0, to: 1, step: 0.01 },
  { name: 'ice', label: 'ice', from: 0, to: 1, step: 0.01 },
  { name: 'frost', label: 'frost', from: 0, to: 1, step: 0.01 },
  { name: 'water', label: 'puddles to flood', from: 0, to: 1, step: 0.01 },
  { name: 'mud', label: 'mud', from: 0, to: 1, step: 0.01 },
  { name: 'litter', label: 'fallen leaves', from: 0, to: 1, step: 0.01 },
  { name: 'fluff', label: 'poplar fluff', from: 0, to: 1, step: 0.01 },
  { name: 'pollen', label: 'pollen', from: 0, to: 1, step: 0.01 },
]

const drivers: (keyof WeatherByHand)[] = ['temperature', 'wind', 'windDirection', 'precipitation']
/** Days that the weather of the settings has lasted, as long as nobody says it */
export const usualLength: ByHand = 'automatic'
/** What the weather leads to, which is set by hand only for tests */
export const resultSliders = weatherSliders.filter(({ name }) => !drivers.includes(name))
