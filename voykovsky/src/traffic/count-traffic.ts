import type { RouteKind } from './traffic-file'

/** Share of the busiest hour, for each hour of a weekday and of a day off */
const weekday = [0.14, 0.08, 0.06, 0.05, 0.07, 0.18, 0.45, 0.8, 1, 0.95, 0.8, 0.76, 0.76, 0.78, 0.8, 0.85, 0.93, 1, 1, 0.92, 0.72, 0.54, 0.38, 0.24]
const dayOff = [0.2, 0.13, 0.09, 0.07, 0.06, 0.09, 0.16, 0.26, 0.38, 0.5, 0.62, 0.7, 0.74, 0.75, 0.75, 0.74, 0.74, 0.73, 0.7, 0.62, 0.52, 0.42, 0.33, 0.26]
/** Cars per hour at the busiest time: for a lane of the avenue, a lane of a street, and a way through a yard */
const flows: Record<RouteKind, number> = { avenue: 620, street: 95, yard: 6 }

/** Cars per hour that take a route or lane of this kind */
export function countTraffic({ kind, hour, isWeekend }: { kind: RouteKind; hour: number; isWeekend: boolean }) {
  const hours = isWeekend ? dayOff : weekday
  const from = Math.floor(hour) % 24
  const share = hours[from] + (hours[(from + 1) % 24] - hours[from]) * (hour - Math.floor(hour))
  // yards wake up with people who leave and come home, and are never quite as empty as the avenue at night
  return flows[kind] * (kind === 'yard' ? 0.12 + 0.88 * share : share)
}
