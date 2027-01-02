import { Color } from 'three/webgpu'
import type { Point2 } from '../area'
import type { FacadeJob } from '../facade-job'
import { scrollPath } from './scroll-path'
import type { WroughtLampDetail } from './wall-detail'

const glass = new Color('#d9d3bd')
const bar = 0.011
/** Lantern as shares of its height: distance from the top and half width */
const housing = [[0, 0.02], [0.12, 0.1], [0.3, 0.3], [0.34, 0.26], [0.92, 0.17], [1, 0.19]]

/** Forged console with scrolls that carries a small six-sided lantern at its end */
export function addWroughtLamp({ job: { face, layers: { metal } }, item: { at, y: [low, high], d, colour } }: { job: FacadeJob; item: WroughtLampDetail }) {
  const paint = new Color(colour)
  const height = high - low
  const arm = high - height * 0.08
  const paths: Point2[][] = [
    [[0.012, low], [0.012, high]],
    [[0, arm], [d, arm]],
    [[0.012, low + height * 0.1], [d * 0.35, low + height * 0.32], [d * 0.62, low + height * 0.62], [d * 0.8, arm]],
    scrollPath({ centre: [d * 0.27, arm - height * 0.2], radius: height * 0.18, turn: Math.PI / 2, winding: 1.4 }),
    scrollPath({ centre: [d * 0.17, low + height * 0.36], radius: height * 0.1, turn: 0, winding: -1.3 }),
  ]
  for (const [i, path] of paths.entries()) metal.tube({ path: path.map(([out, up]) => face.point(at, up, out)), radii: path.map(() => (i < 3 ? bar * 1.3 : bar)), sides: 5, colour: paint })
  const [top, size] = [arm - 0.03, height * 0.48]
  metal.tube({ path: [face.point(at, arm, d), face.point(at, top, d)], radii: [bar, bar], sides: 5, colour: paint })
  const rings = housing.map(([down, half]) => ({ spot: face.point(at, top - down * size, d), radius: half * size }))
  metal.tube({ path: rings.slice(0, 4).map(({ spot }) => spot), radii: rings.slice(0, 4).map(({ radius }) => radius), sides: 6, colour: paint })
  metal.tube({ path: rings.slice(3, 5).map(({ spot }) => spot), radii: rings.slice(3, 5).map(({ radius }) => radius), sides: 6, colour: glass })
  metal.tube({ path: [...rings.slice(4).map(({ spot }) => spot), face.point(at, top - size * 1.1, d)], radii: [...rings.slice(4).map(({ radius }) => radius), 0.01], sides: 6, colour: paint })
}
