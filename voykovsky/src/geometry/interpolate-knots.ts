export type Knot = [at: number, value: number]

/** Smooth monotone curve through knots sorted by position; flat outside of them */
export function interpolateKnots(knots: Knot[], at: number) {
  const last = knots.length - 1
  if (at <= knots[0][0]) return knots[0][1]
  if (at >= knots[last][0]) return knots[last][1]
  const i = knots.findIndex((knot) => knot[0] > at) - 1
  const [x0, y0] = knots[i]
  const [x1, y1] = knots[i + 1]
  const span = x1 - x0
  const t = (at - x0) / span
  const [m0, m1] = [slope(knots, i) * span, slope(knots, i + 1) * span]
  return y0 * (1 + 2 * t) * (1 - t) ** 2 + m0 * t * (1 - t) ** 2 + y1 * t * t * (3 - 2 * t) + m1 * t * t * (t - 1)
}

/** Harmonic mean of the neighbouring slopes, zero at a local extreme, so the curve never overshoots */
function slope(knots: Knot[], i: number) {
  const before = i > 0 ? steepness(knots[i - 1], knots[i]) : undefined
  const after = i < knots.length - 1 ? steepness(knots[i], knots[i + 1]) : undefined
  if (before === undefined || after === undefined) return before ?? after ?? 0
  return before * after <= 0 ? 0 : (2 * before * after) / (before + after)
}

function steepness(a: Knot, b: Knot) {
  return (b[1] - a[1]) / (b[0] - a[0])
}
