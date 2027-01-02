import place from 'place-data'
import type { PlaceLocal } from './place-local'

const moscow: PlaceLocal = {
  plates: { style: 'russian', codes: ['777', '197', '799', '50'] },
  cars: {
    standIns: {},
    // most in Moscow are white, black or grey
    colours: [0.26, 0.23, 0.13, 0.15, 0.08, 0.05, 0.035, 0.02, 0.025, 0.01, 0.01, 0],
    taxis: { colour: '#d9a21b', share: 0.1, bodies: ['hatchback', 'sedan', 'estate'] },
  },
  words: 'moscow',
  speeds: [60, 80],
  houseNumbers: 'russian',
  leafShift: [0, 0, 0, 0],
  people: 1,
  standing: [],
  busy: [],
}

/** Local habits of the place that is shown */
export const local: PlaceLocal = { ...moscow, ...place.local, cars: { ...moscow.cars, ...place.local?.cars } }
