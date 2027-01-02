/** A place where people stand about, wait or sit, from place.json under "local"; metres, x east and z south */
export interface StandingSpot {
  /** group: they stand around a place and look at each other; waiting: along a line, looking to one side; seated: on a bench */
  kind: 'group' | 'waiting' | 'seated'
  /** Middle of a group or bench, or one end of the line */
  at: number[]
  /** Other end of the line */
  to?: number[]
  /** Fewest and most people */
  people: number[]
  /** What those who wait or sit look at */
  look?: number[]
  /** 1 on platforms and bridges */
  level?: number
  /** Where this comes from, or that it is a guess */
  note?: string
}

/** Around a place that draws people: so many more are out at the busiest hour, on ways that begin or end within reach of it */
export interface BusySpot { at: number[]; reach: number; people: number; note?: string }
