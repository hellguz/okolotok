import { Color } from 'three/webgpu'
import { local } from '../place/local'
import { addNumberBox } from './add-number-box'
import type { FacadeJob, FacadePlan } from './facade-job'
import { groundAt } from './ground-at'

const white = new Color('#e6e6e2')
const [width, height] = [1.75, 0.25]

/** Blue plate with street and number near the corner of every long wall */
export function addAddressPlate({ job, plan, gaps }: { job: FacadeJob; plan: FacadePlan; gaps: number[][] }) {
  const { building, face, signs, layers, bottom, style } = job
  if (local.houseNumbers === 'german') return
  if (local.houseNumbers === 'finnish') return addNumberBox({ job, plan, gaps })
  const place = signs.get(building.name)
  if (!place || face.length < 10 || building.levels < 3) return
  const u = 0.45
  if (gaps.some(([a, b]) => u < b && u + width > a)) return
  // the free strip between the windows of the two lowest levels
  const y = Math.max(bottom + style.floor, plan.shopTop + 0.45, groundAt(job, u) + 2.6) - 0.05
  face.box({ builder: layers.metal, min: [u - 0.025, y - 0.025, 0], max: [u + width + 0.025, y + height + 0.025, 0.09], colour: white })
  face.panel({ builder: layers.sign, rect: [u, u + width, y, y + height], d: 0.096, uv: place, colour: white })
}
