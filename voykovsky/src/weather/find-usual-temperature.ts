import { findDayOfYear } from '../environment/find-day-of-year'
import { followYear } from '../environment/follow-year'
import type { Climate } from './climates/climate'

/** Hour at which it is warmest; the coldest is taken as twelve hours away, which is a little early */
const warmestAt = 15

/** Degrees Celsius to expect; swing is the share left of the difference between day and night, which clouds make smaller */
export function findUsualTemperature({ climate, month, day, hour, swing }: { climate: Climate; month: number; day: number; hour: number; swing: number }) {
  const today = findDayOfYear({ month, day })
  const [low, high] = [followYear({ marks: climate.lowest, day: today }), followYear({ marks: climate.highest, day: today })]
  return (low + high) / 2 + ((high - low) / 2) * swing * Math.cos(((hour - warmestAt) / 12) * Math.PI)
}
