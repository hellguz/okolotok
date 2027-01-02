/** Metres: tops that are narrower carry no visible snow, wider ones are big roofs, which nobody sees from above */
const width = { least: 0.03, most: 8 }
const longest = 14
const steepest = 0.8

/** Whether a quad is a nearly level top on which snow is seen: sills, rails, benches. Its corners a, b, c and d run counter-clockwise from above; plain numbers, as this is asked for every quad of a town */
export function isNarrowTop(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, dx: number, dy: number, dz: number) {
  const long = Math.sqrt((ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2)
  const wide = Math.sqrt((bx - cx) ** 2 + (by - cy) ** 2 + (bz - cz) ** 2)
  const least = Math.min(long, wide)
  if (least < width.least || least > width.most || Math.max(long, wide) > longest) return false
  const [ux, uy, uz] = [bx - ax, by - ay, bz - az]
  const [vx, vy, vz] = [dx - ax, dy - ay, dz - az]
  const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
  return ny / Math.sqrt(nx * nx + ny * ny + nz * nz) > steepest
}
