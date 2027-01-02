import { MathUtils } from 'three/webgpu'
import { addLimbs } from './add-limbs'
import { createTreeBuffers, type TreeBuffers } from './create-tree-buffers'
import type { Branch } from './grow-bare-tree'
import { bendEnd, growShoots } from './grow-shoots'
import { growStraightShoots } from './grow-straight-shoots'
import { packTreePart, type TreePart } from './pack-tree-part'
import type { Habit, TreeSpecies } from './tree-species'

type Name = 'near' | 'middle' | 'far' | 'distant' | 'remote' | 'nearShadow' | 'ringShadow' | 'distantShadow'

/** Wood is missing in shadow casters, where ribbons do for the trunk too */
export interface BareParts { wood: TreePart | undefined; twigs: TreePart }

/** keep is the share of the branches that are drawn, bend how far they may be off their real line in metres, thick the least radius of round wood, haze the width over which fine twigs are blurred */
interface Detail { keep: number; bend: number; thick: number; sides: number[]; haze: number; hasShoots?: boolean; isShadow?: boolean }

/** Widest ribbon that fits into the packed widths, metres */
export const widestRibbon = 1.2
/** Radius up to which wood is a fine twig: simpler levels leave out many of them and make up for it with the others */
const fine = 0.009
/** Fine twigs are drawn a little wider, for those that are left out */
const fullness = 1.22
/** Most width of a fine twig in a shadow map, metres */
const widestShadow = 0.045

const details: Record<Name, Detail> = {
  near: { keep: 1, bend: 0.009, thick: 0.013, sides: [18, 7, 5, 3], haze: 0, hasShoots: true },
  middle: { keep: 0.37, bend: 0.035, thick: 0.03, sides: [9, 5, 4, 3], haze: 0 },
  far: { keep: 0.15, bend: 0.08, thick: 0.07, sides: [6, 4, 3, 3], haze: 0.16 },
  distant: { keep: 0.05, bend: 0.22, thick: 0.13, sides: [4, 3, 3, 3], haze: 0.42 },
  remote: { keep: 0.017, bend: 0.4, thick: 0.26, sides: [3, 3, 3, 3], haze: 0.9 },
  nearShadow: { keep: 0.18, bend: 0.06, thick: Infinity, sides: [], haze: 0, isShadow: true },
  ringShadow: { keep: 0.06, bend: 0.12, thick: Infinity, sides: [], haze: 0, isShadow: true },
  distantShadow: { keep: 0.02, bend: 0.3, thick: Infinity, sides: [], haze: 0, isShadow: true },
}

/** Turn the branches of a leafless tree into one geometry set per detail level: round wood, and ribbons that turn to the camera for all that is thinner */
export function meshBareTree({ branches, species, habit, height, hasFineTwigs }: { branches: Branch[]; species: TreeSpecies; habit: Habit; height: number; hasFineTwigs: boolean }): Record<Name, BareParts> {
  const straight = branches.map((branch) => straighten({ branch, bend: details.near.bend }))
  const bent = hasFineTwigs ? straight.map((branch) => bendEnd({ branch, habit })) : straight
  const shoots = hasFineTwigs ? growShoots({ branches: bent, habit }) : growStraightShoots({ branches, habit })
  const close = [...bent, ...shoots]
  // every level hides as much of the sky as the finest one
  const cover = hasFineTwigs ? measure(close).fine * fullness : measure([...branches, ...shoots]).fine
  const barked = { ...species, barkColour: habit.bark ?? species.barkColour }
  const mesh = (detail: Detail) => meshDetail({ branches, close, cover, species: barked, height, detail })
  return { near: mesh(details.near), middle: mesh(details.middle), far: mesh(details.far), distant: mesh(details.distant), remote: mesh(details.remote), nearShadow: mesh(details.nearShadow), ringShadow: mesh(details.ringShadow), distantShadow: mesh(details.distantShadow) }
}

function meshDetail({ branches, close, cover, species, height, detail }: { branches: Branch[]; close: Branch[]; cover: number; species: TreeSpecies; height: number; detail: Detail }): BareParts {
  const { thick, sides, isShadow } = detail
  const kept = branches.slice(0, Math.max(Math.ceil(branches.length * detail.keep), 6)).map((branch) => straighten({ branch, bend: detail.bend }))
  const drawn = detail.hasShoots ? close : kept
  const swell = cover / measure(drawn).fine
  const ribbons = createTreeBuffers()
  drawn.forEach((branch, i) => addRibbon({ ribbons, branch: isShadow ? branch : cutThick({ branch, thick }), swell, detail, tone: (i * 0.618034) % 1 }))
  const twigs = packTreePart(ribbons)
  if (isShadow) return { wood: undefined, twigs }
  const wood = createTreeBuffers()
  const limbs = kept.filter(({ radii }) => radii[0] >= thick).map((branch) => ({ ...cutThin({ branch, thick }), order: findOrder(branch) }))
  addLimbs({ buffers: wood, limbs, species, sides, skipRings: 1, height })
  return { wood: packTreePart(wood), twigs }
}

/** Limb orders of the round wood stand for its thickness */
function findOrder({ order, radii: [radius] }: Branch) {
  if (order === 0) return 0
  return radius > 0.07 ? 1 : radius > 0.03 ? 2 : 3
}

/** Area that branches cover if none hid another, for fine twigs and for all others */
function measure(branches: Branch[]) {
  const sums = { fine: 0, thick: 0 }
  for (const { points, radii } of branches) {
    for (let i = 1; i < points.length; i++) {
      const radius = (radii[i] + radii[i - 1]) / 2
      sums[radius < fine ? 'fine' : 'thick'] += points[i].distanceTo(points[i - 1]) * radius * 2
    }
  }
  return sums
}

/** Leave out the points that hardly change the line of a branch */
function straighten({ branch, bend }: { branch: Branch; bend: number }): Branch {
  const { points, radii } = branch
  const isKept = points.map((_, i) => i === 0 || i === points.length - 1)
  const open = [[0, points.length - 1]]
  for (let part = open.pop(); part; part = open.pop()) {
    const [from, to] = part
    const { x, y, z } = points[from]
    const [runX, runY, runZ] = [points[to].x - x, points[to].y - y, points[to].z - z]
    const length = Math.max(Math.sqrt(runX * runX + runY * runY + runZ * runZ), 1e-6)
    let worst = bend
    let at = 0
    for (let i = from + 1; i < to; i++) {
      const dx = points[i].x - x
      const dy = points[i].y - y
      const dz = points[i].z - z
      const acrossX = dy * runZ - dz * runY
      const acrossY = dz * runX - dx * runZ
      const acrossZ = dx * runY - dy * runX
      const aside = Math.sqrt(acrossX * acrossX + acrossY * acrossY + acrossZ * acrossZ) / length + Math.abs(radii[i] - MathUtils.lerp(radii[from], radii[to], (i - from) / (to - from)))
      if (aside <= worst) continue
      worst = aside
      at = i
    }
    if (at === 0) continue
    isKept[at] = true
    open.push([from, at], [at, to])
  }
  return { ...branch, points: points.filter((_, i) => isKept[i]), radii: radii.filter((_, i) => isKept[i]) }
}

/** The part of a branch that is drawn as round wood ends where its ribbon begins */
function findEnd({ branch: { radii }, thick }: { branch: Branch; thick: number }) {
  const end = radii.findIndex((radius) => radius < thick)
  return end < 0 ? radii.length - 1 : end
}

function cutThin({ branch, thick }: { branch: Branch; thick: number }): Branch {
  const end = findEnd({ branch, thick })
  return { ...branch, points: branch.points.slice(0, end + 1), radii: branch.radii.slice(0, end + 1) }
}

function cutThick({ branch, thick }: { branch: Branch; thick: number }): Branch {
  const end = findEnd({ branch, thick })
  return { ...branch, points: branch.points.slice(end), radii: branch.radii.slice(end) }
}

/** Two points per place on a branch, both in its middle: the shader moves them apart, as wide as the camera needs */
function addRibbon({ ribbons: { positions, normals, colours, indices }, branch: { points, radii }, swell, detail: { haze, isShadow }, tone }: { ribbons: TreeBuffers; branch: Branch; swell: number; detail: Detail; tone: number }) {
  if (points.length < 2) return
  points.forEach((point, i) => {
    const run = points[Math.min(i + 1, points.length - 1)].clone().sub(points[Math.max(i - 1, 0)]).normalize()
    const share = MathUtils.smoothstep(radii[i], fine * 0.6, fine * 1.4)
    const wide = radii[i] * 2 * MathUtils.lerp(swell, 1, share)
    const width = isShadow ? Math.min(wide, Math.max(widestShadow, radii[i] * 2)) : wide
    const start = positions.length / 3
    for (const edge of [0, 0.5]) {
      positions.push(point.x, point.y, point.z)
      normals.push(run.x, run.y, run.z)
      colours.push(packWidth(width), packWidth(Math.max(width, haze * (1 - share))), edge + tone * 0.45, share)
    }
    if (i < points.length - 1) indices.push(start, start + 1, start + 3, start, start + 3, start + 2)
  })
}

/** Small widths need finer steps */
function packWidth(width: number) {
  return Math.sqrt(Math.min(width / widestRibbon, 1))
}
