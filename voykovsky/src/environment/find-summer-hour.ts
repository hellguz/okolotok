import place from 'place-data'
import { advanceDate } from './advance-date'

/** The last Sundays of March and October in the year of advance-date.ts */
const [first, last] = [326, 1029]

/** 1 while clocks are an hour ahead in summer, by the rule of the EU, otherwise 0 */
export function findSummerHour(date: { month: number; day: number; hour: number }) {
  if (!place.time.summerTime) return 0
  // the clocks change in the night, at two and at three
  const { month, day } = advanceDate({ ...date, hours: -2 })
  const at = month * 100 + day
  return at >= first && at < last ? 1 : 0
}
