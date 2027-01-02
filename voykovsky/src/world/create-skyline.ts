import { Color, Mesh, Vector3, type BufferGeometry, type Material } from 'three/webgpu'
import { config } from '../config'
import { createRandom } from '../geometry/create-random'
import { MeshBuilder } from '../geometry/mesh-builder'
import type { Steps } from '../weather/steps'
import type { Area } from './area'
import { groundHeight } from './ground-height'
import { isOnFarRoad } from './is-on-far-road'

interface Block { x: number; z: number; angle: number; width: number; depth: number; height: number; colour: Color }

/** The kinds of house a Moscow district is made of: long slabs of five and nine levels, short blocks, halls and, for the last, towers; sizes in metres */
const forms = [
  { width: [55, 85], depth: 12, height: [15, 17], gap: 48 },
  { width: [30, 60], depth: 14, height: [9, 24], gap: 50 },
  { width: [40, 90], depth: 34, height: [7, 12], gap: 80 },
  { width: [55, 85], depth: 12, height: [15, 17], gap: 48 },
  { width: [60, 110], depth: 12, height: [27, 30], gap: 70 },
  { width: [22, 30], depth: 22, height: [42, 56], gap: 75 },
]
const colours = ['#b9b5ab', '#a9a8a4', '#c3bba8', '#b3a593', '#9fa3a4'].map((c) => new Color(c))
const [treeRange, fewTrees, fromRoads] = [45, 3, 45]
/** Metres between the middles of houses of different districts */
const apart = 75

/** Anonymous districts far beyond the mapped area, only there to give the haze a horizon: no block stands for a real house */
export function createSkyline({ area, material, geometry = buildSkyline(area) }: { area: Area; material: Material; geometry?: BufferGeometry }) {
  const mesh = new Mesh(geometry, material)
  // after ground and roads, before the nearer trees, which let some of it through at their rims
  mesh.renderOrder = -1.5
  return mesh
}

/** Its shape alone, which a worker can build */
export function buildSkyline(area: Area) {
  const steps = buildSkylineInSteps(area)
  for (;;) {
    const step = steps.next()
    if (step.done) return step.value
  }
}

/** The same with a pause after every district, for the running page (see work-in-turns.ts) */
export function* buildSkylineInSteps(area: Area): Steps<ReturnType<MeshBuilder['build']>> {
  const builder = new MeshBuilder()
  const random = createRandom(71)
  const { blocks, district } = config.skyline
  const placed: Block[] = []
  for (let count = 0; count < blocks; count += district) {
    const free = pickDistrict({ random, size: Math.min(district, blocks - count) }).filter((block) => isFree({ area, block }) && placed.every(({ x, z }) => Math.hypot(x - block.x, z - block.z) > apart))
    placed.push(...free)
    yield
  }
  for (const [i, block] of placed.entries()) {
    addBlock({ area, builder, block, start: Math.floor(random() * 500) })
    if (i % district === 0) yield
  }
  return builder.build()
}

/** Rows of equal houses that share their directions, as planned districts do */
function pickDistrict({ random, size }: { random: () => number; size: number }): Block[] {
  const { from, to, towersFrom } = config.skyline
  const [turn, reach, angle] = [random() * Math.PI * 2, from + (to - from) * random(), random() * Math.PI]
  const { width, depth, height, gap } = forms[Math.floor(random() * (reach > towersFrom ? forms.length : forms.length - 1))]
  const [length, tall] = [between(width, random()), between(height, random())]
  const colour = colours[Math.floor(random() * colours.length)]
  const perRow = Math.ceil(Math.sqrt(size))
  return Array.from({ length: size }, (_, i) => {
    const along = ((i % perRow) - perRow / 2) * (length + 28) + random() * 16
    const across = (Math.floor(i / perRow) - perRow / 2) * gap + random() * 12
    return {
      x: Math.cos(turn) * reach + Math.cos(angle) * along - Math.sin(angle) * across,
      z: Math.sin(turn) * reach + Math.sin(angle) * along + Math.cos(angle) * across,
      // now and then a house stands across the others
      angle: angle + (random() < 0.2 ? Math.PI / 2 : 0),
      width: length * (0.6 + random() * 0.5),
      depth,
      height: tall * (0.85 + random() * 0.4),
      colour: colour.clone().multiplyScalar(0.88 + random() * 0.2),
    }
  })
}

function between([least, most]: number[], share: number) {
  return least + (most - least) * share
}

/** Mapped parks stay parks and roads stay open; past the last mapped trees nothing is known, so houses may stand anywhere */
function isFree({ area, block: { x, z } }: { area: Area; block: Block }) {
  if (Math.max(Math.abs(x) - area.halfX, Math.abs(z) - area.halfZ) < 330) return false
  if (isOnFarRoad({ area, x, z, spare: fromRoads })) return false
  const trees = area.beyond.trees.filter((tree) => Math.hypot(tree[0] - x, tree[1] - z) < treeRange)
  if (trees.length >= fewTrees) return false
  return area.beyond.roads.every(({ points }) => points.every((point) => Math.hypot(point[0] - x, point[1] - z) > fromRoads))
}

/** Four walls and a flat roof; u starts at another number for each house, so that no two show the same windows */
function addBlock({ area, builder, block: { x, z, angle, width, depth, height, colour }, start }: { area: Area; builder: MeshBuilder; block: Block; start: number }) {
  const ground = groundHeight({ area, x, z })
  const right = new Vector3(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(width / 2)
  const out = new Vector3(-Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(depth / 2)
  const middle = new Vector3(x, ground, z)
  const feet = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => middle.clone().addScaledVector(right, a).addScaledVector(out, b))
  const tops = feet.map((foot) => foot.clone().setY(ground + height))
  feet.forEach((foot, i) => {
    const next = (i + 1) % feet.length
    const from = start * 100 + i * 200
    builder.quad(foot, feet[next], tops[next], tops[i], [from, 0, from + (i % 2 === 0 ? width : depth), height], colour)
  })
  builder.quad(tops[0], tops[1], tops[2], tops[3], [0, 0, width, depth], colour)
}
