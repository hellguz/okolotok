import type { Point2 } from '../area'
import type { HallOpening } from './railway'

const pieces = 14

/** Points of an arch from left to right; grow widens it on all sides. A niche has a step on both sides instead */
export function findHallArch({ opening: { at, width, spring, rise, kind }, grow }: { opening: HallOpening; grow: number }): Point2[] {
  if (kind === 'niche') return [[at - width / 2, spring], [at - width / 4, spring], [at - width / 4, spring + rise], [at + width / 4, spring + rise], [at + width / 4, spring], [at + width / 2, spring]]
  return Array.from({ length: pieces + 1 }, (_, i): Point2 => {
    const angle = Math.PI * (1 - i / pieces)
    return [at + Math.cos(angle) * (width / 2 + grow), spring + Math.sin(angle) * (rise + (rise ? grow : 0))]
  })
}
