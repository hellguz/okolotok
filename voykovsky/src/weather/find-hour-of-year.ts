import { findDayOfYear } from '../environment/find-day-of-year'
import { hoursOfYear } from './hours-of-year'

/** Hours since the year began; 24 h on the last of December is its beginning again */
export function findHourOfYear({ month, day, hour }: { month: number; day: number; hour: number }) {
  return ((findDayOfYear({ month, day }) - 1) * 24 + hour) % hoursOfYear
}
