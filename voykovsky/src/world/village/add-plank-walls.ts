import type { Color } from 'three/webgpu'
import type { Point3, Spot } from '../street/spot'
import type { StreetMaterial } from '../street/street-parts'

/** Four walls between two corners; upright turns the picture, so that level boards stand */
export function addPlankWalls({ spot, material, min: [u0, y0, w0], max: [u1, y1, w1], colour, isUpright = false }: { spot: Spot; material: StreetMaterial; min: Point3; max: Point3; colour: Color; isUpright?: boolean }) {
  const ring: [number, number][] = [[u0, w1], [u1, w1], [u1, w0], [u0, w0]]
  ring.forEach(([u, w], i) => {
    const [v, x] = ring[(i + 1) % 4]
    const [a, b, c, d]: [Point3, Point3, Point3, Point3] = [[u, y0, w], [v, y0, x], [v, y1, x], [u, y1, w]]
    spot.quad({ material, corners: isUpright ? [b, c, d, a] : [a, b, c, d], colour })
  })
}
