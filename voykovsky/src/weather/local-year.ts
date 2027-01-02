import place from 'place-data'
import { climates } from './climates/climates'
import { WeatherYear } from './weather-year'

/** The year that automatic weather is read from, in the climate of the place */
export const localYear = new WeatherYear(climates[place.climate])
