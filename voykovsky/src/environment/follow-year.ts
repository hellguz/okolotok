/** Value on a day of the year between marks of [day, value], which run on from December into January */
export function followYear({ marks, day }: { marks: [number, number][]; day: number }) {
  const after = marks.findIndex(([at]) => at > day)
  const next = after < 0 ? 0 : after
  const [from, start] = marks[(next + marks.length - 1) % marks.length]
  const [to, end] = marks[next]
  const span = (to - from + 365) % 365 || 365
  return start + ((end - start) * ((day - from + 365) % 365)) / span
}
