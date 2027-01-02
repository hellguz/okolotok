import { texts } from './texts'

/** Hours as 6 h or 2.5 d */
export function writeLength(hours: number) {
  if (hours < 0.5) return texts.justNow
  return hours < 24 ? texts.hours(String(Math.round(hours))) : texts.days(String(Math.round(hours / 2.4) / 10))
}
