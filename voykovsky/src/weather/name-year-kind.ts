import type { YearFront } from './year-front'

/** Name in weather-kinds.ts for what a front of the automatic year brings at some temperature */
export function nameYearKind({ kind, precipitation, wind, temperature }: Pick<YearFront, 'kind' | 'precipitation' | 'wind'> & { temperature: number }) {
  if (precipitation === 0) return kind === 'mist' ? 'mist' : 'clear'
  if (temperature <= 0) return precipitation >= 0.5 && wind >= 7 ? 'blizzard' : 'snowfall'
  if (precipitation >= 0.6) return 'downpour'
  return precipitation >= 0.25 ? 'rain' : 'drizzle'
}
