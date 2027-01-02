import type { Leaf } from './mesh-tree'

/** Side of the cells in which leaves are counted, metres */
const cell = 0.5
/** Leaves farther away hardly matter */
const farthest = 7
/** Share of a cluster square that leaves cover, seen from a random side */
const cover = 0.24
/** With less than this share of the usual number of neighbours, a cluster is a loner */
const company = 0.25
/** Empty cells around the crown, enough to step over its edge without checks */
const margin = Math.ceil(farthest / cell) + 1
const directions = createDirections()

/** Share of the sky each leaf cluster sees through the leaves around it, 0-1, and whether it stands apart from the others */
export function measureSkyLight({ leaves, size }: { leaves: Leaf[]; size: number }) {
  const low = [Infinity, Infinity, Infinity]
  const high = [-Infinity, -Infinity, -Infinity]
  for (const { position: { x, y, z } } of leaves) {
    ;[x, y, z].forEach((value, i) => {
      low[i] = Math.min(low[i], value)
      high[i] = Math.max(high[i], value)
    })
  }
  const [wide, tall, deep] = low.map((value, i) => Math.floor((high[i] - value) / cell) + 1 + margin * 2)
  const counts = new Uint16Array(wide * tall * deep)
  const cells = leaves.map(({ position: { x, y, z } }) => [(x - low[0]) / cell + margin, (y - low[1]) / cell + margin, (z - low[2]) / cell + margin])
  for (const [x, y, z] of cells) counts[(Math.floor(y) * deep + Math.floor(z)) * wide + Math.floor(x)]++
  const perLeaf = (size * size * cover) / (cell * cell)
  const steps = Math.ceil(farthest / cell)
  const measured = cells.map(([x, y, z]) => {
    let light = 0
    for (const { dx, dy, dz, weight } of directions) {
      let depth = 0
      for (let i = 0.8; i < steps; i++) depth += counts[(Math.floor(y + dy * i) * deep + Math.floor(z + dz * i)) * wide + Math.floor(x + dx * i)]
      light += weight * Math.exp(-depth * perLeaf)
    }
    let near = 0
    for (const dy of [-1, 0, 1]) for (const dz of [-1, 0, 1]) for (const dx of [-1, 0, 1]) near += counts[((Math.floor(y) + dy) * deep + Math.floor(z) + dz) * wide + Math.floor(x) + dx]
    return { light, near }
  })
  const usual = measured.map(({ near }) => near).sort((a, b) => a - b)[Math.floor(measured.length / 2)]
  return measured.map(({ light, near }) => ({ light, alone: near < usual * company }))
}

/** The sky counts fully from above and less towards the ground */
function createDirections() {
  const count = 20
  const all = Array.from({ length: count }, (_, i) => {
    const dy = 1 - ((i + 0.5) / count) * 1.45
    const across = Math.sqrt(1 - dy * dy)
    return { dx: Math.cos(i * 2.39996) * across, dy, dz: Math.sin(i * 2.39996) * across, weight: Math.max(0.55 + dy * 0.45, 0.2) }
  })
  const total = all.reduce((sum, { weight }) => sum + weight, 0)
  return all.map((direction) => ({ ...direction, weight: direction.weight / total }))
}
