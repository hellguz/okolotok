/** Smooth line through knots of place and value that never overshoots them */
export class Curve {
  private readonly slopes: number[]

  constructor(private readonly knots: [number, number][]) {
    if (knots.length < 2) throw new Error('A curve needs two knots')
    const steps = knots.slice(1).map(([at, value], i) => (value - knots[i][1]) / (at - knots[i][0]))
    this.slopes = knots.map((_, i) => meanSlope({ before: steps[i - 1] ?? steps[i], after: steps[i] ?? steps[i - 1] }))
  }

  at(place: number) {
    const { knots, slopes } = this
    const last = knots.length - 1
    if (place <= knots[0][0]) return knots[0][1]
    if (place >= knots[last][0]) return knots[last][1]
    let i = 0
    while (place > knots[i + 1][0]) i++
    const [from, start] = knots[i]
    const [to, end] = knots[i + 1]
    const size = to - from
    const t = (place - from) / size
    const [square, cube] = [t * t, t * t * t]
    return start * (2 * cube - 3 * square + 1) + end * (3 * square - 2 * cube) + size * (slopes[i] * (cube - 2 * square + t) + slopes[i + 1] * (cube - square))
  }
}

/** Zero at a peak, otherwise the harmonic mean, which keeps the line between its knots */
function meanSlope({ before, after }: { before: number; after: number }) {
  return before * after <= 0 ? 0 : (2 * before * after) / (before + after)
}
