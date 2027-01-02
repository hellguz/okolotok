import { MathUtils } from 'three/webgpu'
import { fieldGrid } from './field-grid'
import { findUnevenness } from './find-unevenness'
import type { SnowField } from './snow-field'
import type { Steps } from './steps'

const { wide, rim, pace } = fieldGrid

/** Clods of one size: metres between them, height of the highest, share of the places where one lies, and share of them that also lies where the heap is smooth */
interface Clods { apart: number; high: number; share: number; smooth: number }

/** What shovels and ploughs throw: loads that slumped to mounds, slabs, lumps as big as a shovel, and what broke off them */
const sizes: Clods[] = [
  { apart: 2.7, high: 0.3, share: 0.8, smooth: 1 },
  { apart: 1.15, high: 0.18, share: 0.8, smooth: 0.75 },
  { apart: 0.55, high: 0.16, share: 0.7, smooth: 0.35 },
  { apart: 0.3, high: 0.1, share: 0.5, smooth: 0.2 },
]
/** Share of the height of clods by which the heap between them is lower, so that it does not grow */
const sunk = 0.4
/** Dirt and height in metres from which snow is a heap that somebody threw */
const thrown = { dirt: [0.005, 0.08], height: [0.03, 0.28] }
/** Closeness of the places with many clods, and how uneven the snow is where they begin and where they are closest */
const crumbled = { close: 0.55, from: 0.7, to: 1.05 }
/** How much a clod leans to one side, as a share of its height */
const tilt = 0.55
/** Rows done in one step */
const rowsPerStep = 16

/** Lays clods on the heaps of a field. They depend on the place alone, so that cells side by side fit together */
export function* throwClods({ up, dirt, blend, bare, left, top }: SnowField): Steps<void> {
  for (let row = 0; row < wide; row++) {
    if (row % rowsPerStep === 0) yield
    for (let column = 0; column < wide; column++) {
      const at = row * wide + column
      if (up[at] <= thrown.height[0] || dirt[at] <= thrown.dirt[0]) continue
      const share = MathUtils.smoothstep(up[at], thrown.height[0], thrown.height[1]) * MathUtils.smoothstep(dirt[at], thrown.dirt[0], thrown.dirt[1]) * (1 - blend[at]) * (1 - bare[at])
      if (share > 0) up[at] += share * findClods({ x: left + (column - rim) * pace, z: top + (row - rim) * pace })
    }
  }
}

/** Metres by which clods change the height of a heap at a place */
function findClods({ x, z }: { x: number; z: number }) {
  const many = MathUtils.smoothstep(findUnevenness({ x: x * crumbled.close, z: z * crumbled.close }), crumbled.from, crumbled.to)
  let height = 0
  for (const [n, clods] of sizes.entries()) height += (findHighest({ x, z, clods, seed: n * 7919 }) - sunk) * clods.high * MathUtils.lerp(clods.smooth, 1, many)
  return height
}

/** Height of the highest clod of one size at a place, 0 between them to about 1 */
function findHighest({ x, z, clods: { apart, share }, seed }: { x: number; z: number; clods: Clods; seed: number }) {
  const [u, v] = [x / apart, z / apart]
  const [column, row] = [Math.floor(u), Math.floor(v)]
  let highest = 0
  for (let i = column - 1; i <= column + 1; i++) for (let j = row - 1; j <= row + 1; j++) {
    const chance = mixUp(i, j, seed)
    if (chance > share) continue
    const [turn, size] = [mixUp(i, j, seed + 1) * Math.PI * 2, mixUp(i, j, seed + 2)]
    const [toX, toZ] = [u - i - mixUp(i, j, seed + 3), v - j - mixUp(i, j, seed + 4)]
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
    const reach = 0.45 + size * 0.45
    // longer than wide, with blunt corners
    const [along, across] = [(toX * cos + toZ * sin) / reach, (toZ * cos - toX * sin) / (reach * 0.72)]
    const inside = 1 - Math.abs(along) ** 3 - Math.abs(across) ** 3
    if (inside > 0) highest = Math.max(highest, Math.sqrt(inside) * (0.55 + size * 0.45) * (1 + along * tilt))
  }
  return highest
}

/** A number from 0 to 1 that is always the same for the same three */
function mixUp(a: number, b: number, c: number) {
  let n = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 2147483647)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  n = Math.imul(n ^ (n >>> 16), 1911520717)
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296
}
