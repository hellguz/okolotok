import { Color } from 'three/webgpu'
import { letterKey } from '../materials/letter-key'
import type { FacadeJob, FacadePlan } from './facade-job'
import { findHouseNumber } from './find-house-number'
import { groundAt } from './ground-at'

const black = new Color('#1b1c1d')
const frame = new Color('#3a3c3d')
const glow = new Color('#f4f2ea')
/** Height, depth and the height of the figures */
const [height, depth, figures] = [0.32, 0.12, 0.2]
/** Width of one figure */
const figure = 0.13

/** Lit white box with the number of the house near the corner of every long wall, as Helsinki asks for */
export function addNumberBox({ job, plan, gaps }: { job: FacadeJob; plan: FacadePlan; gaps: number[][] }) {
  const { building, face, signs, layers, bottom, style } = job
  const number = findHouseNumber(building.name)
  if (!number || face.length < 10) return
  const uv = signs.get(letterKey(number))
  if (!uv) return
  const width = Math.max(number.length * figure + 0.14, height)
  const u = 0.4
  if (gaps.some(([a, b]) => u < b && u + width > a)) return
  const y = building.levels < 2 ? bottom + 2.1 : Math.max(bottom + style.floor, plan.shopTop + 0.45, groundAt(job, u) + 2.6) - 0.05
  const middle = u + width / 2
  const half = (number.length * figure) / 2
  const low = y + (height - figures) / 2
  face.box({ builder: layers.metal, min: [u - 0.015, y - 0.015, 0], max: [u + width + 0.015, y + height + 0.015, depth - 0.02], colour: frame })
  face.box({ builder: layers.entranceLamp, min: [u, y, 0.02], max: [u + width, y + height, depth], colour: glow })
  face.panel({ builder: layers.sign, rect: [middle - half, middle + half, low, low + figures], d: depth + 0.006, uv, colour: black })
}
