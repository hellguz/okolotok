import { createRandom } from '../geometry/create-random'
import { findLeafRim, leafKinds, slimmest, type LeafKind } from '../litter/leaf-kinds'

interface Leaf { x: number; y: number; turn: number; radius: number; kind: LeafKind; tone: number; rank: number; lean: [number, number]; curl: number; slim: number }
interface Page { data: Uint8Array; first: number; size: number }

/** How many leaves lie over each other at any spot of a closed carpet */
const layers = 3
/** Share of the square around a leaf that it covers */
const filled = 0.33
/** Slope of the two sides of a middle vein, and the share of the half length that they are wide */
const fold = { slope: 0.14, width: 0.1 }
/** A pixel that no leaf ever covers */
const bare = [128, 128, 128, 255]
/** Directions from the tip to the stalk for which the rim is worked out beforehand */
const directions = 720

/** Draws a carpet of fallen leaves of one kind into its layer: tone in red (0 yellow, 1 dark brown), slopes in green and blue, and in alpha the share of leaves from which on this one lies there. The first to fall lie on top, so a thin carpet has whole leaves */
export function fillLeafTile({ data, size, kind }: { data: Uint8Array; size: number; kind: LeafKind }) {
  const { layer, width, radius: [least, most] } = leafKinds[kind]
  const page = { data, first: layer * size * size, size }
  for (let i = 0; i < size * size; i++) data.set(bare, (page.first + i) * 4)
  const random = createRandom(4417 + layer)
  const rims = Float32Array.from({ length: directions + 1 }, (_, i) => findLeafRim({ kind, angle: (i / directions) * Math.PI }))
  const count = Math.round((layers * width * width) / (filled * (least + most) ** 2))
  for (let i = 0; i < count; i++) drawLeaf({ page, rims, leaf: createLeaf({ random, kind, rank: 1 - (i + 1) / count }) })
}

function createLeaf({ random, kind, rank }: { random: () => number; kind: LeafKind; rank: number }): Leaf {
  const { radius: [least, most], width } = leafKinds[kind]
  const radius = (least + (most - least) * random()) / width
  return { x: random(), y: random(), turn: random() * Math.PI * 2, radius, kind, tone: random(), rank, lean: [(random() - 0.5) * 0.6, (random() - 0.5) * 0.6], curl: 0.3 + random() * 0.7, slim: slimmest + (1 - slimmest) * random() }
}

function drawLeaf({ page, rims, leaf }: { page: Page; rims: Float32Array; leaf: Leaf }) {
  const { data, first, size } = page
  const { x, y, turn, radius, kind, tone, rank, lean, curl, slim } = leaf
  const far = Math.ceil(radius * size * 1.1)
  const [column, row] = [Math.round(x * size), Math.round(y * size)]
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  const top = toByte(rank * 0.97)
  for (let j = -far; j <= far; j++) {
    const line = first + wrap(row + j, size) * size
    for (let i = -far; i <= far; i++) {
      const u = (i * cos + j * sin) / (radius * size)
      const v = (j * cos - i * sin) / (radius * size * slim)
      const away = Math.sqrt(u * u + v * v)
      // beyond the tip and its shadow
      if (away > 1.16) continue
      const angle = Math.atan2(v, u)
      const reach = rims[Math.round((Math.abs(angle) / Math.PI) * directions)]
      const at = (line + wrap(column + i, size)) * 4
      if (away > reach) {
        // a thin shadow on the leaves below
        if (away < reach + 0.16) data[at] = Math.min(data[at] + 26, 255)
        continue
      }
      const vein = kind === 'maple' ? Math.abs(Math.sin(angle * 3.5)) * away : Math.abs(v)
      const shade = tone * 0.78 + (away / reach) ** 3 * 0.14 - (vein < 0.045 ? 0.08 : 0)
      // the rim bends up, the middle lies flat
      const bent = curl * away ** 2
      const side = kind !== 'maple' && Math.abs(v) < fold.width ? Math.sign(v) * fold.slope : 0
      data[at] = toByte(shade + 0.04)
      data[at + 1] = toByte(0.5 + (lean[0] - (i / far) * bent - sin * side) * 0.5)
      data[at + 2] = toByte(0.5 + (lean[1] - (j / far) * bent + cos * side) * 0.5)
      data[at + 3] = top
    }
  }
}

function wrap(value: number, size: number) {
  return ((value % size) + size) % size
}

function toByte(value: number) {
  return Math.min(Math.max(value, 0), 1) * 255
}
