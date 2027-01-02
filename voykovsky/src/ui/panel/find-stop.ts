import { spellLengths } from './spell-lengths'

/** The stop of the slider that is nearest to a number of hours */
export function findStop(hours: number) {
  const distances = spellLengths.map((length) => Math.abs(length - hours))
  return distances.indexOf(Math.min(...distances))
}
