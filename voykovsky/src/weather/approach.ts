/** Value moved towards a goal by at most the given steps, which it never passes */
export function approach(value: number, goal: number, stepUp: number, stepDown = stepUp) {
  return goal > value ? Math.min(value + stepUp, goal) : Math.max(value - stepDown, goal)
}
