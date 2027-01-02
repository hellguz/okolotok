import type { YearFront } from '../year-front'

/** Values through the year as [day, value] */
export type Marks = [number, number][]

/** What the made-up year of a region is drawn from */
export interface Climate {
  /** Usual lowest and highest temperature of a day in the middle of each month */
  lowest: Marks
  highest: Marks
  /** Degrees: how far cold and warm air go from the usual, and what clear, dull and wet weather adds, as clear winter days are cold and clear summer days warm */
  spread: Marks
  byKind: Record<YearFront['kind'], Marks>
  /** Share of dry fronts with sun, hours that dry weather lasts on average, hours that rain or snow lasts on average, and its usual strength */
  fairShare: Marks
  dryHours: Marks
  wetHours: Marks
  strength: Marks
  /** Shares of wet fronts that are short downpours, and storms with much snow or rain */
  downpours: Marks
  blizzards: Marks
  /** Share of clear dawns with mist */
  mists: Marks
  /** Typical weather from a day of the year (month * 100 + day) until the next line; snow lies without falling, and wet leaves lie after rain */
  usual: { from: number; weather: string }[]
  /** Picks one year out of all that could be */
  seed: number
}
