/** Some hours of the same weather. A list of them is the past that everything lying and standing on the ground is worked out from */
export interface Spell {
  hours: number
  /** Degrees Celsius */
  temperature: number
  /** Share of the heaviest rain or snowfall */
  precipitation: number
  /** Metres per second */
  wind: number
  /** Degrees clockwise from north that the wind comes from */
  windFrom: number
  /** 1 under an open sky, 0 under closed clouds */
  openSky: number
  /** Metres of snow and share of full hollows that are there at least when it begins, for kinds of weather that start with some */
  snow: number
  puddles: number
}
