/** Value of a column at a place between marks of [place, value, value, ...]; what lies between is mixed as eyes see it, by ratios */
export function betweenMarks({ marks, at, column = 1 }: { marks: number[][]; at: number; column?: number }) {
  const next = marks.findIndex(([place]) => place >= at)
  if (next === 0) return marks[0][column]
  if (next < 0) return marks[marks.length - 1][column]
  const [before, after] = [marks[next - 1], marks[next]]
  const share = (at - before[0]) / (after[0] - before[0])
  return before[column] ** (1 - share) * after[column] ** share
}
