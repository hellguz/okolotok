import { createRandom } from '../geometry/create-random'
import { slushLayer } from '../litter/litter-map-layout'
import { addGrain } from './add-grain'

interface Field { values: Float32Array; size: number }

/** Lumps of wet ice: how many, their radius as a share of the tile, how much rarer big ones are, and how deep they may lie below each other */
const lumps = { count: 9500, least: 0.0032, most: 0.042, rarity: 3.4, sunk: 0.55 }
/** Their round outline is bent by noise: corners across the tile and push as a share of the tile */
const bends: [number, number][] = [[23, 0.012], [71, 0.0045], [190, 0.0014]]
/** Pores of the ice: corners across the tile and weight */
const pores: [number, number][] = [[90, 0.045], [210, 0.035], [430, 0.03]]
/** Sand and grit: how many grains, their radius as a share of the tile, and how much rarer big ones are */
const grit = { count: 42000, least: 0.0005, most: 0.0036, rarity: 9 }
/** The least value of a grain; what is left between is the mark at which more dirt makes it show */
const faintest = 0.25

/** Draws wet crumbled ice that repeats without a seam: height in red with deep hollows between the lumps, slopes in green and blue, and in alpha single grains of sand, each with its own mark from which amount of dirt on it shows */
export function fillSlushTile({ data, size }: { data: Uint8Array; size: number }) {
  const [round, grains] = [0, 1].map(() => new Float32Array(size * size))
  addLumps({ values: round, size })
  const heights = bend({ values: round, size })
  pores.forEach(([count, weight], i) => addGrain({ heights, size, count, weight, seed: 720 + i }))
  addGrit({ values: grains, size })
  const slopes = [findSlopes({ values: heights, size, x: 1, y: 0 }), findSlopes({ values: heights, size, x: 0, y: 1 })]
  const steep = findSpread(slopes[0]) * 3.2
  const { low, high } = findRange(heights)
  for (let i = 0; i < heights.length; i++) {
    const to = (slushLayer * size * size + i) * 4
    data[to] = clampByte(((heights[i] - low) / (high - low)) * 255)
    data[to + 1] = clampByte((slopes[0][i] / steep) * 127 + 128)
    data[to + 2] = clampByte((slopes[1][i] / steep) * 127 + 128)
    data[to + 3] = clampByte(grains[i] * 255)
  }
}

/** Domes of all sizes heaped over each other */
function addLumps({ values, size }: Field) {
  const random = createRandom(700)
  for (let i = 0; i < lumps.count; i++) {
    const radius = (lumps.least + (lumps.most - lumps.least) * random() ** (lumps.rarity * 2)) * size
    const [x, y, turn, narrow] = [random() * size, random() * size, random() * Math.PI, 0.62 + random() * 0.38]
    const [c, s] = [Math.cos(turn), Math.sin(turn)]
    // big lumps rise further, but not by as much as they are wider
    const [rise, base] = [(radius / size / lumps.most) ** 0.55, -random() * lumps.sunk * 0.4]
    for (let dy = -Math.ceil(radius); dy <= radius; dy++) {
      for (let dx = -Math.ceil(radius); dx <= radius; dx++) {
        const [u, v] = [(dx * c + dy * s) / radius, (dy * c - dx * s) / (radius * narrow)]
        const left = 1 - u * u - v * v
        if (left <= 0) continue
        const to = wrap(Math.round(y) + dy, size) * size + wrap(Math.round(x) + dx, size)
        values[to] = Math.max(values[to], base * rise + rise * Math.sqrt(left))
      }
    }
  }
}

/** Cornered grains, seldom touching */
function addGrit({ values, size }: Field) {
  const random = createRandom(710)
  for (let i = 0; i < grit.count; i++) {
    const radius = (grit.least + (grit.most - grit.least) * random() ** grit.rarity) * size
    const [x, y, turn, mark] = [random() * size, random() * size, random() * Math.PI, faintest + (1 - faintest) * random()]
    const [narrow, skew] = [0.7 + random() * 0.5, random() * 2.4 - 1.2]
    const [c, s, reach] = [Math.cos(turn), Math.sin(turn), Math.ceil(radius * 1.5 + 1)]
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const [a, b] = [Math.floor(x) + dx, Math.floor(y) + dy]
        const [u, v] = [(a - x) * c + (b - y) * s, (b - y) * c - (a - x) * s]
        const away = Math.max(Math.abs(u) * narrow, Math.abs(v) * 1.35, Math.abs(u + v * skew) * 0.95)
        const share = Math.min(Math.max(radius - away + 0.5, 0), 1)
        const to = wrap(b, size) * size + wrap(a, size)
        values[to] = Math.max(values[to], share * mark)
      }
    }
  }
}

/** Pushes a picture about by noise, so that nothing in it stays round */
function bend({ values, size }: Field) {
  const [aside, down] = [0, 1].map((way) => {
    const push = new Float32Array(size * size)
    bends.forEach(([count, weight], i) => addGrain({ heights: push, size, count, weight: weight * size, seed: 730 + i * 2 + way }))
    return push
  })
  return values.map((_, i) => readSmoothly({ values, size, x: (i % size) + aside[i], y: Math.floor(i / size) + down[i] }))
}

function readSmoothly({ values, size, x, y }: Field & { x: number; y: number }) {
  const [left, top] = [Math.floor(x), Math.floor(y)]
  const [e, f] = [x - left, y - top]
  const [column, right, row, below] = [wrap(left, size), wrap(left + 1, size), wrap(top, size) * size, wrap(top + 1, size) * size]
  return (values[row + column] * (1 - e) + values[row + right] * e) * (1 - f) + (values[below + column] * (1 - e) + values[below + right] * e) * f
}

/** How much a picture falls along one axis */
function findSlopes({ values, size, x, y }: Field & { x: number; y: number }) {
  return values.map((_, i) => {
    const [column, row] = [i % size, Math.floor(i / size)]
    return values[wrap(row - y, size) * size + wrap(column - x, size)] - values[wrap(row + y, size) * size + wrap(column + x, size)]
  })
}

function findSpread(values: Float32Array) {
  return Math.sqrt(values.reduce((sum, value) => sum + value * value, 0) / values.length)
}

/** The heights that all but one in a hundred pixels lie between */
function findRange(values: Float32Array) {
  const sorted = values.slice().sort()
  return { low: sorted[Math.floor(sorted.length * 0.01)], high: sorted[Math.floor(sorted.length * 0.99)] }
}

function wrap(value: number, size: number) {
  return ((value % size) + size) % size
}

function clampByte(value: number) {
  return Math.min(Math.max(Math.round(value), 0), 255)
}
