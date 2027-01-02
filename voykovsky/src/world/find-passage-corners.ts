import type { Area, Passage, Point2 } from './area'

/** Corners of a way through a building: both sides of one end, then both sides of the other end, going round the outline */
export function findPassageCorners({ area, passage }: { area: Area; passage: Passage }): Point2[] {
  const { rings } = area.buildings[passage.building]
  return passage.ends.flatMap(({ ring, edge, at }) => {
    const { points } = rings[ring]
    const [a, b] = [points[edge], points[(edge + 1) % points.length]]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    return at.map((metres): Point2 => [a[0] + ((b[0] - a[0]) * metres) / length, a[1] + ((b[1] - a[1]) * metres) / length])
  })
}
