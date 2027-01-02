/** Value between marks of [at, value], and that of the nearest mark outside them */
export function readMarks(marks: [number, number][], at: number) {
  if (at <= marks[0][0]) return marks[0][1]
  for (let i = 1; i < marks.length; i++) {
    if (at >= marks[i][0]) continue
    const share = (at - marks[i - 1][0]) / (marks[i][0] - marks[i - 1][0])
    return marks[i - 1][1] + (marks[i][1] - marks[i - 1][1]) * share
  }
  return marks[marks.length - 1][1]
}
