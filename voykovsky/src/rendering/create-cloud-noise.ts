const size = 64

/** Billowy noise that repeats in every direction, one byte per place in a cube. Its values are spread evenly, so a share of the sky can be asked for */
export function createCloudNoise() {
  const values = new Float32Array(size ** 3)
  for (const [cells, weight] of [[4, 0.55], [8, 0.28], [16, 0.17]]) addBillows({ values, cells, weight })
  return spreadEvenly(values)
}

/** Adds round lumps, one at a random place in each cell */
function addBillows({ values, cells, weight }: { values: Float32Array; cells: number; weight: number }) {
  const points = Float32Array.from({ length: cells ** 3 * 3 }, (_, i) => scatter(i + cells * 7919))
  const width = size / cells
  for (let i = 0; i < values.length; i++) {
    const [x, y, z] = [(i % size) / width, (Math.floor(i / size) % size) / width, Math.floor(i / size ** 2) / width]
    const [cx, cy, cz] = [Math.floor(x), Math.floor(y), Math.floor(z)]
    let nearest = 1
    // no lists in here, because it runs twenty million times
    for (let pz = cz - 1; pz <= cz + 1; pz++) {
      for (let py = cy - 1; py <= cy + 1; py++) {
        for (let px = cx - 1; px <= cx + 1; px++) {
          const at = ((((pz + cells) % cells) * cells + ((py + cells) % cells)) * cells + ((px + cells) % cells)) * 3
          const [dx, dy, dz] = [px + points[at] - x, py + points[at + 1] - y, pz + points[at + 2] - z]
          nearest = Math.min(nearest, dx * dx + dy * dy + dz * dz)
        }
      }
    }
    values[i] += (1 - Math.sqrt(nearest)) * weight
  }
}

/** Replaces every value by its rank */
function spreadEvenly(values: Float32Array) {
  const order = values.slice().sort()
  const [least, most] = [order[0], order[order.length - 1]]
  const steps = 1024
  const ranks = new Float32Array(steps + 1)
  for (const value of order) ranks[Math.floor(((value - least) / (most - least)) * steps)]++
  for (let i = 1; i <= steps; i++) ranks[i] += ranks[i - 1]
  return Uint8Array.from(values, (value) => (ranks[Math.floor(((value - least) / (most - least)) * steps)] / values.length) * 255)
}

/** The same number between 0 and 1 for the same seed */
function scatter(seed: number) {
  const value = Math.sin(seed * 12.9898) * 43758.5453
  return value - Math.floor(value)
}
