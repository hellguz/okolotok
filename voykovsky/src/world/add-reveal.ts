import type { Color } from 'three/webgpu'
import type { FacadeJob } from './facade-job'

/** Four inner sides of a hole in a wall; isSmall leaves out the upper and the lower one from afar, while the upright ones stay, as they cover the pane when seen along the wall */
export function addReveal({ job: { layers: { plaster }, face }, rect: [u0, u1, y0, y1], depth, colour, isSmall = false }: { job: FacadeJob; rect: number[]; depth: number; colour: Color; isSmall?: boolean }) {
  const d = -depth
  const uv = [0, 0, depth, y1 - y0]
  const flat = [0, 0, u1 - u0, depth]
  plaster.quad(face.point(u0, y0, 0), face.point(u0, y0, d), face.point(u0, y1, d), face.point(u0, y1, 0), uv, colour)
  plaster.quad(face.point(u1, y0, d), face.point(u1, y0, 0), face.point(u1, y1, 0), face.point(u1, y1, d), uv, colour)
  plaster.isSmall = isSmall
  plaster.quad(face.point(u0, y1, d), face.point(u1, y1, d), face.point(u1, y1, 0), face.point(u0, y1, 0), flat, colour)
  plaster.quad(face.point(u0, y0, 0), face.point(u1, y0, 0), face.point(u1, y0, d), face.point(u0, y0, d), flat, colour)
  plaster.isSmall = false
}
