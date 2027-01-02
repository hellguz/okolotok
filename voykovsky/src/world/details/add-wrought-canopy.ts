import { Color, type Vector3 } from 'three/webgpu'
import type { Point2 } from '../area'
import type { FacadeJob } from '../facade-job'
import { scrollPath } from './scroll-path'
import type { WroughtCanopyDetail } from './wall-detail'

const steps = 28
const bar = 0.011
/** Scrolls of a side bracket as shares of its depth: middle, radius, angle of the outer end and winding */
const scrolls: { centre: Point2; radius: number; turn: number; winding: number }[] = [
  { centre: [0.27, -0.27], radius: 0.23, turn: 2.4, winding: 1.5 },
  { centre: [0.62, -0.19], radius: 0.15, turn: 3.6, winding: -1.4 },
  { centre: [0.86, -0.12], radius: 0.09, turn: 2.2, winding: 1.3 },
  { centre: [0.13, -0.66], radius: 0.12, turn: 1.4, winding: -1.4 },
  { centre: [0.09, -0.92], radius: 0.07, turn: 1.2, winding: 1.3 },
]

/** Black sheet roof with flat wings and a raised middle, a pierced fringe and forged brackets below its sides */
export function addWroughtCanopy({ job, item }: { job: FacadeJob; item: WroughtCanopyDetail }) {
  const { face, layers: { metal }, traces } = job
  const { at: [from, to], y: [wing, crown], d, fascia, fringe } = item
  const paint = new Color(item.colour)
  const shade = paint.clone().multiplyScalar(0.7)
  const places = Array.from({ length: steps + 1 }, (_, i) => i / steps)
  const height = (t: number) => wing + (crown - wing) * rise(t)
  const spot = (t: number, drop: number, out: number) => face.point(from + (to - from) * t, height(t) - drop, out)
  const roof = places.map((t) => [spot(t, -0.05, 0), spot(t, 0, d)])
  const front = places.map((t) => [spot(t, 0, d), spot(t, fascia, d)])
  for (const [points, colour] of [[roof, paint], [front, paint]] as const) {
    metal.grid({ points, colour })
    metal.grid({ points: points.map((row) => [...row].reverse()), colour: shade })
  }
  for (const u of [from, to]) {
    face.box({ builder: metal, min: [u - 0.012, wing - fascia, 0], max: [u + 0.012, wing + 0.04, d], colour: paint })
    addBracket({ job, item, u, colour: paint })
  }
  // a round bar closes both edges of the pierced strip
  for (const drop of [0, fascia]) metal.tube({ path: places.map((t) => spot(t, drop, d + 0.012)), radii: places.map(() => 0.014), sides: 5, colour: paint })
  if (fringe) addFringe({ job, item, spot: (u, drop) => spot((u - from) / (to - from), fascia + drop, d), colour: paint })
  traces.addShelter([[from, 0], [to, 0], [to, d], [from, d]].map(([u, out]) => face.point(u, wing, out)))
}

/** Row of small rings and points under the front edge */
function addFringe({ job: { layers: { metal } }, item: { at: [from, to], fringe = 0 }, spot, colour }: { job: FacadeJob; item: WroughtCanopyDetail; spot: (u: number, drop: number) => Vector3; colour: Color }) {
  const count = Math.round((to - from) / (fringe * 1.1))
  const width = (to - from) / count
  for (let i = 0; i < count; i++) {
    const u = from + (i + 0.5) * width
    const loop = [[-0.5, 0], [-0.42, 0.55], [0, 1], [0.42, 0.55], [0.5, 0]].map(([a, b]) => spot(u + a * width, b * fringe))
    metal.tube({ path: loop, radii: loop.map(() => 0.008), sides: 4, colour })
    const ring = [[0, 0.62], [-0.2, 0.36], [0, 0.1], [0.2, 0.36], [0, 0.62]].map(([a, b]) => spot(u + a * width, b * fringe))
    metal.tube({ path: ring, radii: ring.map(() => 0.007), sides: 4, colour })
  }
}

function addBracket({ job: { face, layers: { metal } }, item: { y: [wing], d, fascia, bracket }, u, colour }: { job: FacadeJob; item: WroughtCanopyDetail; u: number; colour: Color }) {
  const place = ([out, up]: Point2) => face.point(u, wing - fascia + up * bracket, Math.max(out * d, 0.012))
  const curve: Point2[] = Array.from({ length: 11 }, (_, i) => {
    const angle = (i / 10) * (Math.PI / 2)
    return [1 - Math.cos(angle), -1 + Math.sin(angle)]
  })
  const paths = [curve.map(([out, up]): Point2 => [out * 0.97, up]), [[0, 0], [0, -1.08]] satisfies Point2[], ...scrolls.map(scrollPath)]
  for (const [i, path] of paths.entries()) metal.tube({ path: path.map(place), radii: path.map(() => (i < 2 ? bar * 1.4 : bar)), sides: 5, colour })
}

/** Flat at both ends, a soft hump between */
function rise(t: number) {
  const share = Math.min(Math.max((t - 0.17) / 0.66, 0), 1)
  return ((1 - Math.cos(share * Math.PI * 2)) / 2) ** 0.72
}
