import { Color, Vector3 } from 'three/webgpu'
import { config } from '../../config'
import type { MeshBuilder } from '../../geometry/mesh-builder'
import type { Area, ClippedHedge } from '../area'
import { groundHeight } from '../ground-height'
import type { StreetParts } from './street-parts'

const greens = ['#6c8a3c', '#7f9748', '#5a7a36', '#96994a', '#8d7c45'].map((colour) => new Color(colour))
const clippedGreens = ['#4f6b2c', '#5d7a33', '#6b8839', '#45602a', '#7a9544'].map((colour) => new Color(colour))
const heart = new Color('#35431f')
/** Leaves on a square metre of a clipped hedge */
const clippedLeaves = 80
const twig = new Color('#4b3f30')
const snow = new Color(1, 1, 1)
const bushGap = 0.32
const capSides = 7
/** Marks the caps of snow for the hedge material, which hides them without snow */
export const snowCapUv = -9
const leavesPerBush = 60
/** Golden angle: spreads the leaves of a bush evenly */
const turn = 2.39996

/** Low sparse hedges of small loose bushes, photo 134286138658282 */
export function addHedges({ area, parts }: { area: Area; parts: StreetParts }) {
  for (const line of area.street.hedges) {
    for (let i = 1; i < line.length; i++) {
      const [[ax, az], [bx, bz]] = [line[i - 1], line[i]]
      const count = Math.max(Math.round(Math.hypot(bx - ax, bz - az) / bushGap), 1)
      for (let k = 0; k < count; k++) {
        const seed = i * 1000 + k
        // some bushes have died
        if (noise(Math.floor(seed / 5)) < 0.12) continue
        const x = ax + ((bx - ax) * k) / count + (noise(seed + 0.3) - 0.5) * 0.25
        const z = az + ((bz - az) * k) / count + (noise(seed + 0.6) - 0.5) * 0.25
        addBush({ builder: parts.at({ material: 'hedge', x, z }), foot: new Vector3(x, groundHeight({ area, x, z }), z), seed })
      }
    }
  }
}

/** Dense hedges cut to a box: a dark heart under a skin of leaves */
export function addClippedHedges({ area, parts }: { area: Area; parts: StreetParts }) {
  for (const hedge of area.street.clippedHedges ?? []) {
    hedge.points.slice(1).forEach(([bx, bz], i) => {
      const [ax, az] = hedge.points[i]
      const count = Math.max(Math.round(Math.hypot(bx - ax, bz - az)), 1)
      const posts = Array.from({ length: count + 1 }, (_, k) => {
        const [x, z] = [ax + ((bx - ax) * k) / count, az + ((bz - az) * k) / count]
        return new Vector3(x, groundHeight({ area, x, z }), z)
      })
      posts.slice(1).forEach((to, k) => addClippedPiece({ builder: parts.at({ material: 'hedge', x: to.x, z: to.z }), from: posts[k], to, hedge, seed: i * 1000 + k, isFirst: k === 0, isLast: k === count - 1 }))
    })
  }
}

/** About a metre of a clipped hedge; only its ends get a closing face */
function addClippedPiece({ builder, from, to, hedge, seed, isFirst, isLast }: { builder: MeshBuilder; from: Vector3; to: Vector3; hedge: ClippedHedge; seed: number; isFirst: boolean; isLast: boolean }) {
  const { height, width } = hedge
  const along = to.clone().sub(from)
  const across = new Vector3(-along.z, 0, along.x).normalize()
  const spot = (share: number, side: number, y: number) => from.clone().addScaledVector(along, share).addScaledVector(across, side).add(new Vector3(0, y, 0))
  const [half, top] = [width / 2 - 0.07, height - 0.08]
  const uv: [number, number, number, number] = [0.3, 0.3, 0.4, 0.4]
  builder.quad(spot(0, half, 0.08), spot(1, half, 0.08), spot(1, half, top), spot(0, half, top), uv, heart)
  builder.quad(spot(1, -half, 0.08), spot(0, -half, 0.08), spot(0, -half, top), spot(1, -half, top), uv, heart)
  builder.quad(spot(0, half, top), spot(1, half, top), spot(1, -half, top), spot(0, -half, top), uv, heart)
  if (isFirst) builder.quad(spot(0, -half, 0.08), spot(0, half, 0.08), spot(0, half, top), spot(0, -half, top), uv, heart)
  if (isLast) builder.quad(spot(1, half, 0.08), spot(1, -half, 0.08), spot(1, -half, top), spot(1, half, top), uv, heart)
  const length = along.length()
  const count = Math.round(length * (height * 2 + width) * clippedLeaves)
  for (let i = 0; i < count; i++) {
    // place on the unrolled skin: up one side, over the top, down the other
    const way = noise(seed * 0.71 + i * 1.31) * (height * 2 + width)
    const lump = (noise(seed + Math.floor(i / 9)) - 0.5) * 0.07
    const isTop = way > height && way < height + width
    const side = way <= height ? 1 : -1
    const middle = isTop ? spot(noise(seed + i * 0.37), way - height - width / 2, height + lump) : spot(noise(seed + i * 0.37), side * (width / 2 + lump), 0.06 + (way <= height ? way : way - height - width) * 0.95)
    addSkinLeaf({ builder, middle, seed: seed + i * 0.83 })
  }
  for (const [share, isEnd] of [[0, isFirst], [1, isLast]] as const) {
    for (let i = 0; isEnd && i < width * height * clippedLeaves; i++) addSkinLeaf({ builder, middle: spot(share, (noise(i * 1.7 + seed) - 0.5) * width, 0.06 + noise(i * 2.3 + seed) * height * 0.95), seed: seed + i * 0.53 })
  }
}

function addSkinLeaf({ builder, middle, seed }: { builder: MeshBuilder; middle: Vector3; seed: number }) {
  const across = new Vector3(noise(seed) - 0.5, noise(seed + 1.1) - 0.5, noise(seed + 2.3) - 0.5).normalize()
  const along = new Vector3(noise(seed + 3.7) - 0.5, noise(seed + 4.1), noise(seed + 5.9) - 0.5).normalize()
  const corners = [[-1, 0], [0, -1], [1, 0], [0, 1]].map(([a, b]) => middle.clone().addScaledVector(across, a * 0.055).addScaledVector(along, b * 0.08))
  builder.quad(corners[0], corners[1], corners[2], corners[3], [0, 0, 0.1, 0.1], clippedGreens[Math.floor(noise(seed + 0.9) * clippedGreens.length)])
}

/** A few twigs with small tilted leaves around them */
function addBush({ builder, foot, seed }: { builder: MeshBuilder; foot: Vector3; seed: number }) {
  const height = 0.34 + noise(seed + 0.1) * 0.2
  const radius = 0.24 + noise(seed + 0.2) * 0.08
  for (let i = 0; i < 3; i++) {
    const tip = new Vector3(Math.cos(i * turn + seed) * radius * 0.7, height * 0.85, Math.sin(i * turn + seed) * radius * 0.7).add(foot)
    const side = new Vector3(0.006, 0, 0.006)
    builder.triangle(foot.clone().sub(side), foot.clone().add(side), tip, twig)
  }
  if (config.weather.hasSnow) addCap({ builder, foot, height, radius, seed })
  for (let i = 0; i < leavesPerBush; i++) {
    const rise = 0.12 + (i / leavesPerBush) * 0.88
    const reach = radius * Math.sqrt(1 - (rise - 0.45) ** 2 * 2.2) * (0.55 + noise(seed + i * 0.7) * 0.5)
    const angle = i * turn + seed
    const middle = new Vector3(Math.cos(angle) * reach, rise * height, Math.sin(angle) * reach).add(foot)
    const across = new Vector3(noise(i + seed) - 0.5, (noise(i * 1.3 + seed) - 0.5) * 0.7, noise(i * 1.7 + seed) - 0.5).normalize().multiplyScalar(0.035)
    const along = new Vector3(Math.cos(angle), 0.4, Math.sin(angle)).normalize().multiplyScalar(0.05)
    const corners = [[-1, 0], [0, -1], [1, 0], [0, 1]].map(([a, b]) => middle.clone().addScaledVector(across, a).addScaledVector(along, b))
    builder.quad(corners[0], corners[1], corners[2], corners[3], [0, 0, 0.1, 0.1], greens[Math.floor(noise(seed * 0.37 + i) * greens.length)])
  }
}

/** Load of snow on a bush: a lumpy dome that hangs over its edge */
function addCap({ builder, foot, height, radius, seed }: { builder: MeshBuilder; foot: Vector3; height: number; radius: number; seed: number }) {
  const rings = [{ wide: 1, high: 0.74, melt: 0 }, { wide: 0.62, high: 1.06, melt: 0.6 }].map(({ wide, high, melt }) => Array.from({ length: capSides }, (_, i) => {
    const angle = (i / capSides) * Math.PI * 2
    const lump = 0.85 + noise(seed + i * 2.3 + wide) * 0.3
    return { point: new Vector3(Math.cos(angle) * radius * wide * lump, height * high * (0.92 + lump * 0.08), Math.sin(angle) * radius * wide * lump).add(foot), melt }
  }))
  const top = new Vector3(0, height * 1.16, 0).add(foot)
  for (let i = 0; i < capSides; i++) {
    const next = (i + 1) % capSides
    const [low, high] = rings
    builder.quad(low[next].point, low[i].point, high[i].point, high[next].point, [snowCapUv, low[i].melt, snowCapUv, high[i].melt], snow)
    builder.triangle(high[next].point, high[i].point, top, snow, [snowCapUv, high[i].melt, snowCapUv, high[i].melt, snowCapUv, 1])
  }
}

/** Repeatable value from 0 to 1 */
function noise(seed: number) {
  const value = Math.sin(seed * 12.9898) * 43758.5453
  return value - Math.floor(value)
}
