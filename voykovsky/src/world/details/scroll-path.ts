import type { Point2 } from '../area'

const steps = 13

/** Forged spiral that starts at its outer end and winds round centre; turn is the angle of that end, winding the direction and number of turns */
export function scrollPath({ centre: [x, y], radius, turn, winding }: { centre: Point2; radius: number; turn: number; winding: number }): Point2[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps
    const angle = turn + winding * t * Math.PI * 2
    const size = radius * (1 - 0.82 * t)
    return [x + Math.cos(angle) * size, y + Math.sin(angle) * size]
  })
}
