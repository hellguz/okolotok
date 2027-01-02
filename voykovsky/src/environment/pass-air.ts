import { betweenMarks } from './between-marks'

/** Share of red, green and blue that is left of the light of a low sun, from one of the lists in config.sun.low */
export function passAir({ marks, elevation }: { marks: number[][]; elevation: number }) {
  return [1, 2, 3].map((column) => betweenMarks({ marks, at: elevation, column }))
}
