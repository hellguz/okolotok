/** Some hours of the same kind of weather in the automatic year */
export interface YearFront {
  /** Hours since the year began on the first of January */
  start: number
  hours: number
  kind: 'fair' | 'dull' | 'wet' | 'mist'
  /** Share of the heaviest rain or snowfall; the temperature decides which of them it is */
  precipitation: number
  wind: number
  /** Degrees clockwise from north that the wind comes from */
  windFrom: number
  cloudCover: number
  cloudDensity: number
}
