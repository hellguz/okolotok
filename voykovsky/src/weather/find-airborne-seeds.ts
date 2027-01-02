import { followYear } from '../environment/follow-year'

/** What trees let fly in dry weather through the year, as [day, share]: poplar fluff from late May to the end of June, birch pollen from late April to the middle of May; dates as usual for Moscow, the curve is a guess */
const fluff: [number, number][] = [[140, 0], [152, 0.6], [159, 1], [167, 1], [175, 0.4], [184, 0]]
const pollen: [number, number][] = [[108, 0], [117, 0.7], [122, 1], [128, 1], [136, 0.3], [145, 0]]

/** fluff and pollen for a day of the year */
export function findAirborneSeeds(day: number) {
  return { fluff: followYear({ marks: fluff, day }), pollen: followYear({ marks: pollen, day }) }
}
