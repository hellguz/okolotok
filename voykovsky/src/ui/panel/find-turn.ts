/** Degrees clockwise from the top at which a point lies, seen from the middle of a round control */
export function findTurn({ element, x, y }: { element: Element; x: number; y: number }) {
  const { left, top, width, height } = element.getBoundingClientRect()
  const degrees = (Math.atan2(x - left - width / 2, top + height / 2 - y) * 180) / Math.PI
  return (degrees + 360) % 360
}
