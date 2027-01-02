import { Color } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import { scrollPath } from './scroll-path'
import type { GrilleDetail } from './wall-detail'

const half = 0.007
/** Heights of the level bars as shares of the whole */
const levels = [0.02, 0.3, 0.7, 0.98]

/** Forged window grille: close bars below, scrolls above; bulge is how far its lower part bellies out */
export function addGrille({ job: { face, layers: { metal } }, item }: { job: FacadeJob; item: GrilleDetail }) {
  const { at: [a, b], y: [low, high], d, pitch, bulge = 0 } = item
  const colour = new Color(item.colour)
  const height = high - low
  const out = (share: number) => d + bulge * Math.sin(Math.min(share / 0.75, 1) * Math.PI) ** 0.8
  const count = Math.max(Math.round((b - a) / pitch), 2)
  const step = (b - a) / count
  const wasFine = metal.isFine
  metal.isFine = true
  for (let i = 0; i <= count; i++) {
    const u = a + i * step
    if (bulge) {
      const path = Array.from({ length: 9 }, (_, k) => face.point(u, low + (height * k) / 8, out(k / 8)))
      metal.tube({ path, radii: path.map(() => half * 1.2), sides: 4, colour })
    } else face.box({ builder: metal, min: [u - half, low, d - half], max: [u + half, high, d + half], colour, hasBack: true })
    if (i < count && !bulge) face.box({ builder: metal, min: [u + step / 2 - half * 0.8, low, d - half], max: [u + step / 2 + half * 0.8, low + height * levels[1], d + half], colour, hasBack: true })
  }
  for (const share of levels) {
    const [y, front] = [low + height * share, out(share)]
    face.box({ builder: metal, min: [a, y - 0.013, front - 0.01], max: [b, y + 0.013, front + 0.01], colour, hasBack: true })
    if (front > 0.05) for (const u of [a, b]) face.box({ builder: metal, min: [u - half, y - half, 0], max: [u + half, y + half, front], colour })
  }
  if (!bulge) {
    const size = Math.min((b - a) / 9, height * 0.11)
    const middle = low + height * 0.84
    for (let i = 0; i < 4; i++) for (const side of [-1, 1]) {
      const centre = a + ((i + 0.5) * (b - a)) / 4 + side * size * 0.95
      const path = scrollPath({ centre: [centre, middle], radius: size, turn: side > 0 ? Math.PI : 0, winding: side * 1.5 }).map(([u, y]) => face.point(u, y, d + 0.012))
      metal.tube({ path, radii: path.map(() => 0.008), sides: 4, colour })
    }
  }
  metal.isFine = wasFine
}
