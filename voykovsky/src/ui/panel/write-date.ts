import { texts } from './texts'

/** Such as 20 January */
export function writeDate({ month, day }: { month: number; day: number }) {
  return `${day} ${texts.months[month - 1]}`
}
