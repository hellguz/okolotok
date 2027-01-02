import { createRandom } from '../geometry/create-random'
import { currentLayer } from '../litter/litter-map-layout'
import { addGrain } from './add-grain'

type Stamp = (away: { x: number; y: number }) => number
interface Field { values: Float32Array; size: number }

/** Roll waves: how many, half their width and the length of their back as shares of the tile, and how much steeper the front is */
const rolls = { count: 210, wide: [0.035, 0.17], long: [0.012, 0.05], front: 4.5 }
/** Ripples between them: waves across the tile and weight */
const ripples: [number, number][] = [[19, 0.16], [43, 0.09], [89, 0.04]]
/** Noise that bends the crests: corners across the tile and push as a share of the tile */
const bends: [number, number][] = [[7, 0.05], [17, 0.024], [41, 0.007]]
/** Flakes of foam in clumps, crumbs of leaves and dirt, and their radius as a share of the tile */
const foam = { clumps: 34, flakes: 26, spread: 0.035, least: 0.0012, most: 0.006 }
const crumbs = { count: 130, least: 0.0016, most: 0.0065 }

/** Draws running water that repeats without a seam, downstream to the left: height in red, slopes along and across the flow in green and blue, and in alpha what drifts on it, foam above and dirt below the middle */
export function fillCurrentTile({ data, size }: { data: Uint8Array; size: number }) {
  const [rolling, drift] = [0, 1].map(() => new Float32Array(size * size))
  addRolls({ values: rolling, size })
  const heights = bend({ values: rolling, size })
  ripples.forEach(([count, weight], i) => addGrain({ heights, size, count, weight, seed: 510 + i }))
  addFoam({ values: drift, size })
  addCrumbs({ values: drift, size })
  const slopes = [findSlopes({ values: heights, size, x: 1, y: 0 }), findSlopes({ values: heights, size, x: 0, y: 1 })]
  const steep = findSpread(slopes[0]) * 3
  const high = findSpread(heights) * 3
  const middle = heights.reduce((sum, value) => sum + value, 0) / heights.length
  for (let i = 0; i < heights.length; i++) {
    const to = (currentLayer * size * size + i) * 4
    data[to] = toByte((heights[i] - middle) / high)
    data[to + 1] = toByte(slopes[0][i] / steep)
    data[to + 2] = toByte(slopes[1][i] / steep)
    data[to + 3] = toByte(drift[i])
  }
}

/** Short crests bowed downstream, steep in front and flat behind, as thin water runs down a street */
function addRolls(field: Field) {
  const random = createRandom(500)
  for (let i = 0; i < rolls.count; i++) {
    const big = random() ** 1.6
    const wide = mix(rolls.wide, big)
    const long = mix(rolls.long, big * 0.7 + random() * 0.3)
    const [bow, high, lean] = [0.25 + random() * 0.5, 0.4 + big, (random() - 0.5) * 0.35]
    stamp({ ...field, middle: [random(), random()], reach: [long * 4 + wide, wide], draw: ({ x, y }) => {
      const side = y / wide
      const behind = x - side * side * wide * bow - y * lean
      const profile = Math.exp(-Math.abs(behind) / long * (behind < 0 ? rolls.front : 1))
      return (1 - side * side) ** 2 * profile * high
    } })
  }
}

/** Pushes crests to and fro along the flow, because a clean arc looks drawn */
function bend({ values, size }: Field) {
  const [push, high] = [0, 1].map(() => new Float32Array(size * size))
  bends.forEach(([count, weight], i) => addGrain({ heights: push, size, count, weight, seed: 550 + i }))
  addGrain({ heights: high, size, count: 9, weight: 1.1, seed: 560 })
  return values.map((_, i) => {
    const column = (i % size) + push[i] * size
    const [left, row] = [Math.floor(column), i - (i % size)]
    const [from, to] = [values[row + wrap(left, size)], values[row + wrap(left + 1, size)]]
    return (from + (to - from) * (column - left)) * Math.min(Math.max(0.75 + high[i] * 1.5, 0.15), 1.5)
  })
}

function addFoam(field: Field) {
  const random = createRandom(530)
  for (let i = 0; i < foam.clumps; i++) {
    const [x, y] = [random(), random()]
    const count = foam.flakes * (0.3 + random() * 1.4)
    for (let k = 0; k < count; k++) {
      // clumps are drawn out along the flow
      const middle = [x + (random() + random() - 1) * foam.spread * 2.4, y + (random() + random() - 1) * foam.spread * 0.6]
      const radius = mix([foam.least, foam.most], random() ** 2.5)
      const bright = 0.35 + random() * 0.65
      // a bubble is brightest at its rim
      stamp({ ...field, middle, reach: [radius, radius], draw: (away) => {
        const far = Math.hypot(away.x, away.y) / radius
        return far < 1 ? bright * (0.45 + 0.55 * far) * Math.min((1 - far) * 5, 1) : 0
      } })
    }
  }
}

function addCrumbs(field: Field) {
  const random = createRandom(540)
  for (let i = 0; i < crumbs.count; i++) {
    const long = mix([crumbs.least, crumbs.most], random() ** 2)
    const [turn, slim, dark] = [random() * Math.PI, 0.3 + random() * 0.5, 0.5 + random() * 0.5]
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
    stamp({ ...field, middle: [random(), random()], reach: [long, long], draw: ({ x, y }) => {
      const far = Math.hypot(x * cos + y * sin, (y * cos - x * sin) / slim) / long
      return -dark * Math.min(Math.max(1 - far, 0) * 3, 1)
    } })
  }
}

/** Adds a shape around a place, going on at the other side of the tile */
function stamp({ values, size, middle: [x, y], reach: [wide, high], draw }: Field & { middle: number[]; reach: number[]; draw: Stamp }) {
  for (let row = Math.floor((y - high) * size); row <= (y + high) * size; row++) for (let column = Math.floor((x - wide) * size); column <= (x + wide) * size; column++) {
    const away = { x: column / size - x, y: row / size - y }
    if (Math.abs(away.y) > high) continue
    values[wrap(row, size) * size + wrap(column, size)] += draw(away)
  }
}

function findSlopes({ values, size, x, y }: Field & { x: number; y: number }) {
  return values.map((_, i) => {
    const [column, row] = [i % size, Math.floor(i / size)]
    return values[wrap(row + y, size) * size + wrap(column + x, size)] - values[wrap(row - y, size) * size + wrap(column - x, size)]
  })
}

function findSpread(values: Float32Array) {
  return Math.sqrt(values.reduce((sum, value) => sum + value * value, 0) / values.length)
}

function wrap(value: number, size: number) {
  return ((value % size) + size) % size
}

function mix([from, to]: number[], share: number) {
  return from + (to - from) * share
}

function toByte(value: number) {
  return Math.min(Math.max(value * 0.5 + 0.5, 0), 1) * 255
}
