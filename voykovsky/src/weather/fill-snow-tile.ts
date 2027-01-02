import { createRandom } from '../geometry/create-random'
import { addGrain } from './add-grain'
import { addFootprints, trailTile } from './add-footprints'

/** Lumps across the tile per layer of soft noise, and the weight of each layer */
const lumps: [number, number][] = [[4, 1], [9, 0.55]]
/** The same for the finer grain, whose waves run in all directions */
const grain: [number, number][] = [[17, 0.17], [37, 0.075], [83, 0.034], [181, 0.017]]
/** Little clods that fell or were blown there, and their radius as a share of the tile */
const clods = { count: 320, least: 0.0016, most: 0.0065 }
/** How steep the slopes of soft lumps and of grain are drawn, in a tile of 512 pixels */
const steepness = { lumps: 3, grain: 5 }
/** Metres that the ground under trodden snow is uneven by, per layer of grain */
const trampled: [number, number][] = [[7, 0.014], [17, 0.011], [41, 0.0055], [97, 0.0022], [211, 0.0011]]

/** Draws loose and trodden snow that repeat without a seam: height in red, slopes in green and blue, fine crumbs in alpha */
export function fillSnowTile({ data, size }: { data: Uint8Array; size: number }) {
  fillLoose({ data, size })
  fillTrodden({ data, size })
}

function fillLoose({ data, size }: { data: Uint8Array; size: number }) {
  const [soft, fine, crumbs, rough] = [0, 1, 2, 3].map(() => new Float32Array(size * size))
  lumps.forEach(([count, weight], i) => addLumps({ heights: soft, size, count, weight, seed: 300 + i }))
  grain.forEach(([count, weight], i) => addGrain({ heights: fine, size, count, weight, seed: 320 + i }))
  grain.slice(1).forEach(([count, weight], i) => addGrain({ heights: crumbs, size, count, weight, seed: 321 + i }))
  // wind smooths one place and leaves the next one crumbly
  addGrain({ heights: rough, size, count: 5, weight: 1, seed: 330 })
  for (let i = 0; i < fine.length; i++) fine[i] *= 0.35 + ease(Math.min(Math.max(rough[i] * 1.3 + 0.5, 0), 1)) * 0.85
  addClods({ heights: fine, size, seed: 340 })
  const heights = soft.map((value, i) => value + fine[i])
  const scale = size / 512
  const slopes = soft.map((value, i) => value * steepness.lumps * scale + fine[i] * steepness.grain * scale)
  write({ data, size, first: 0, heights, slopes, crumbs })
}

/** Heights in metres, so that slopes come out as they are; the drawn ones reach up to 1, 45 degrees */
function fillTrodden({ data, size }: { data: Uint8Array; size: number }) {
  const [heights, crumbs] = [0, 1].map(() => new Float32Array(size * size))
  trampled.forEach(([count, weight], i) => addGrain({ heights, size, count, weight, seed: 350 + i }))
  grain.slice(1).forEach(([count, weight], i) => addGrain({ heights: crumbs, size, count, weight, seed: 360 + i }))
  addFootprints({ heights, size })
  const scale = size / trailTile.width / 4
  write({ data, size, first: size * size, heights, slopes: heights.map((value) => value * scale), crumbs, turn: trailTile.turn })
}

/** Turn is the angle between the tile and the map, by which slopes are turned back */
function write({ data, size, first, heights, slopes, crumbs, turn = 0 }: { data: Uint8Array; size: number; first: number; heights: Float32Array; slopes: Float32Array; crumbs: Float32Array; turn?: number }) {
  const [low, high] = findRange(heights)
  const [least, most] = findRange(crumbs)
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x
      const to = (first + i) * 4
      const across = slopes[y * size + ((x + 1) % size)] - slopes[y * size + ((x + size - 1) % size)]
      const along = slopes[((y + 1) % size) * size + x] - slopes[((y + size - 1) % size) * size + x]
      data[to] = ((heights[i] - low) / (high - low)) * 255
      data[to + 1] = toByte(0.5 - (across * cos - along * sin))
      data[to + 2] = toByte(0.5 - (across * sin + along * cos))
      data[to + 3] = ((crumbs[i] - least) / (most - least)) * 255
    }
  }
}

/** Smooth noise on a grid that closes on itself */
function addLumps({ heights, size, count, weight, seed }: { heights: Float32Array; size: number; count: number; weight: number; seed: number }) {
  const random = createRandom(seed)
  const grid = Float32Array.from({ length: count * count }, random)
  for (let y = 0; y < size; y++) {
    const v = (y / size) * count
    const [row, below] = [Math.floor(v), (Math.floor(v) + 1) % count]
    const t = ease(v - row)
    for (let x = 0; x < size; x++) {
      const u = (x / size) * count
      const [column, right] = [Math.floor(u), (Math.floor(u) + 1) % count]
      const s = ease(u - column)
      const top = grid[row * count + column] * (1 - s) + grid[row * count + right] * s
      const bottom = grid[below * count + column] * (1 - s) + grid[below * count + right] * s
      heights[y * size + x] += (top * (1 - t) + bottom * t) * weight
    }
  }
}

/** Half sunk balls of snow */
function addClods({ heights, size, seed }: { heights: Float32Array; size: number; seed: number }) {
  const random = createRandom(seed)
  for (let i = 0; i < clods.count; i++) {
    const radius = (clods.least + (clods.most - clods.least) * random() ** 3) * size
    const [column, row] = [random() * size, random() * size]
    const far = Math.ceil(radius)
    for (let y = Math.floor(row) - far; y <= row + far; y++) for (let x = Math.floor(column) - far; x <= column + far; x++) {
      const away = Math.hypot(x - column, y - row) / radius
      if (away >= 1) continue
      heights[(((y % size) + size) % size) * size + (((x % size) + size) % size)] += ease(1 - away) * (radius / size) * 6
    }
  }
}

function ease(t: number) {
  return t * t * t * (t * (t * 6 - 15) + 10)
}

function findRange(values: Float32Array) {
  let [low, high] = [Infinity, -Infinity]
  for (const value of values) {
    low = Math.min(low, value)
    high = Math.max(high, value)
  }
  return [low, high]
}

function toByte(value: number) {
  return Math.min(Math.max(value, 0), 1) * 255
}
