/** The part of its expected time after which a step is this far; the rest is for steps that take longer */
const reached = 0.88

/** How far a step looks after some of its expected time: even at first, then ever slower, but it always moves and never arrives */
export function creep(time: number) {
  if (time <= 1) return Math.max(time, 0) * reached
  const rest = 1 - reached
  return 1 - rest / (1 + (time - 1) * reached / rest)
}
