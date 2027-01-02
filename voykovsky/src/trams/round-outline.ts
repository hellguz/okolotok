/** Corner points of a rectangle with round corners about 0, each with the direction away from it */
export function roundOutline({ width, height, radius, steps }: { width: number; height: number; radius: number; steps: number }) {
  const [x, y] = [width / 2 - radius, height / 2 - radius]
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([right, up], corner) => Array.from({ length: steps + 1 }, (_, i) => {
    const angle = ((corner + i / steps) * Math.PI) / 2
    const [across, along] = [Math.cos(angle), Math.sin(angle)]
    return { x: right * x + across * radius, y: up * y + along * radius, across, along, right, up }
  }))
}
