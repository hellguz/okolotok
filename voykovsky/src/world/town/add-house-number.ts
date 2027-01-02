import { Color } from 'three/webgpu'
import { letterKey } from '../../materials/letter-key'
import { findHouseNumber } from '../find-house-number'
import type { TownHole, TownJob } from './town-job'

const white = new Color('#e9e8e2')
const enamel = new Color('#1d3f7d')
const height = 0.2
/** Distance to the door, clear of its surround */
const gap = 0.24
const figures = 0.105
/** Width of one figure */
const figure = 0.068

/** Small blue enamel plate with the number of the house beside its first door */
export function addHouseNumber({ job: { face, building, layers, signs }, holes }: { job: TownJob; holes: TownHole[] }) {
  const number = findHouseNumber(building.name)
  const door = holes.find(({ kind, level }) => level === 0 && (kind === 'door' || kind === 'entry'))
  if (!number || !door) return
  const uv = signs.get(letterKey(number))
  if (!uv) throw new Error(`The house number ${number} is not in the label texture`)
  const width = Math.max(number.length * figure + 0.09, 0.2)
  const [u0, u1, floor] = door.rect
  const y = floor + 1.75
  const isFree = (u: number) => u > 0.1 && u + width < face.length - 0.1 && holes.every(({ rect: [a, b, low, high] }) => u > b + 0.03 || u + width < a - 0.03 || y > high || y + height < low)
  const u = [u0 - gap - width, u1 + gap].find(isFree)
  if (u === undefined) return
  face.box({ builder: layers.metal, min: [u, y, 0], max: [u + width, y + height, 0.016], colour: white })
  face.box({ builder: layers.metal, min: [u + 0.009, y + 0.009, 0.01], max: [u + width - 0.009, y + height - 0.009, 0.02], colour: enamel })
  const [middle, half] = [u + width / 2, (number.length * figure) / 2]
  const low = y + (height - figures) / 2
  face.panel({ builder: layers.sign, rect: [middle - half, middle + half, low, low + figures], d: 0.024, uv, colour: white })
}
