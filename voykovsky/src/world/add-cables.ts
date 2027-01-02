import { Color } from 'three/webgpu'
import type { FacadeJob, FacadePlan } from './facade-job'
import { scatter } from './scatter'

const black = new Color('#232323')
const span = 3.2

/** Bundle of cables hanging from hook to hook between the two lowest rows of windows */
export function addCables({ job: { building, face, layers: { metal }, bottom, style }, plan, gaps }: { job: FacadeJob; plan: FacadePlan; gaps: number[][] }) {
  if (face.length < 12) return
  const y = Math.max(bottom + style.floor, plan.shopTop) - 0.16
  const count = Math.floor((face.length - 1) / span)
  for (let i = 0; i < count; i++) {
    const [from, to] = [0.5 + i * span, 0.5 + (i + 1) * span]
    if (gaps.some(([a, b, top]) => top > y - 0.4 && from < b && to > a)) continue
    for (const line of [0, 1]) {
      const sag = 0.04 + scatter(building.id % 9973 + i, line) * 0.16
      const path = [0, 0.25, 0.5, 0.75, 1].map((t) => face.point(from + t * span, y - line * 0.05 - 4 * sag * t * (1 - t), 0.12))
      metal.tube({ path, radii: path.map(() => 0.014), sides: 3, colour: black })
    }
    face.box({ builder: metal, min: [from - 0.02, y - 0.06, 0], max: [from + 0.02, y + 0.02, 0.14], colour: black })
  }
}
