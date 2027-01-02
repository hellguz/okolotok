/** Lowest and highest sun of the table of clear skies, in degrees; above, the sky hardly changes */
const [lowest, highest] = [-14, 58]

/** How the table is laid out: turns away from the sun, rises above the horizon and heights of the sun, all closer together where the sky changes fast */
export const skyTable = {
  turns: 40,
  rises: 40,
  suns: 48,
  /** Height of the sun in degrees for a place from 0 to 1 in the table, and the other way round */
  elevationAt: (place: number) => lowest + (highest - lowest) * place ** 2,
  placeOf: (elevation: number) => Math.sqrt(Math.min(Math.max((elevation - lowest) / (highest - lowest), 0), 1)),
}
