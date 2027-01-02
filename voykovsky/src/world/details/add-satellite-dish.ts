import { Color } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import type { DishDetail } from './wall-detail'

const sides = 14
const arm = new Color('#77797a')

/** Dish on a short arm, tilted up and to the south */
export function addSatelliteDish({ job: { face, layers: { metal } }, item: { at, y, radius, d = 0, colour } }: { job: FacadeJob; item: DishDetail }) {
  const paint = new Color(colour)
  const spot = (angle: number, size: number, deep: number) => face.point(at + Math.cos(angle) * size, y + Math.sin(angle) * size, d + 0.42 - deep - Math.sin(angle) * size * 0.35)
  const rings = [[0.02, 0.1], [0.55, 0.07], [1, 0]].map(([share, deep]) => Array.from({ length: sides + 1 }, (_, i) => spot((i / sides) * Math.PI * 2, share * radius, deep)))
  metal.grid({ points: rings, colour: paint })
  metal.grid({ points: [...rings].reverse(), colour: paint })
  metal.tube({ path: [face.point(at, y - 0.1, d), face.point(at, y - 0.1, d + 0.22), face.point(at, y, d + 0.32)], radii: [0.02, 0.02, 0.02], sides: 5, colour: arm })
  metal.tube({ path: [face.point(at, y - radius, d + 0.45), face.point(at, y - radius * 0.3, d + 0.42 + radius)], radii: [0.012, 0.012], sides: 4, colour: arm })
}
