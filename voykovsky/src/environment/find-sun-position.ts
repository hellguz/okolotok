import { MathUtils } from 'three/webgpu'
import { config } from '../config'
import { findDayOfYear } from './find-day-of-year'
import { findSummerHour } from './find-summer-hour'

const { DEG2RAD, RAD2DEG } = MathUtils

/** Elevation and azimuth (clockwise from north) of the sun in degrees, good to about half a degree */
export function findSunPosition({ month, day, hour }: { month: number; day: number; hour: number }) {
  const { place } = config
  const turn = ((findDayOfYear({ month, day }) - 1 + (hour - 12) / 24) / 365) * Math.PI * 2
  const declination = 0.006918 - 0.399912 * Math.cos(turn) + 0.070257 * Math.sin(turn) - 0.006758 * Math.cos(2 * turn) + 0.000907 * Math.sin(2 * turn)
  const minutesFast = 229.18 * (0.000075 + 0.001868 * Math.cos(turn) - 0.032077 * Math.sin(turn) - 0.014615 * Math.cos(2 * turn) - 0.040849 * Math.sin(2 * turn))
  const solarHour = hour - place.zone - findSummerHour({ month, day, hour }) + place.longitude / 15 + minutesFast / 60
  const hourAngle = (solarHour - 12) * 15 * DEG2RAD
  const latitude = place.latitude * DEG2RAD
  const elevation = Math.asin(Math.sin(latitude) * Math.sin(declination) + Math.cos(latitude) * Math.cos(declination) * Math.cos(hourAngle))
  const fromSouth = Math.atan2(Math.sin(hourAngle), Math.cos(hourAngle) * Math.sin(latitude) - Math.tan(declination) * Math.cos(latitude))
  return { elevation: elevation * RAD2DEG, azimuth: (fromSouth * RAD2DEG + 540) % 360 }
}
