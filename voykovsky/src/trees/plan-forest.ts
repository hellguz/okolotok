import { Color, MathUtils, Matrix4, Quaternion, Vector3 } from 'three/webgpu'
import { config } from '../config'
import { createRandom } from '../geometry/create-random'
import type { Area } from '../world/area'
import { groundHeight } from '../world/ground-height'
import { pickCloseTrees } from './pick-close-trees'
import { planFallenLoads, type FallenLoad } from './plan-fallen-loads'
import { treeSpecies, type TreeSpecies } from './tree-species'

type AreaTree = Area['trees'][number]

/** middle and reach bound the whole tree; fallen is where its snow comes down */
export interface Tree { position: Vector3; middle: Vector3; reach: number; matrix: Matrix4; colour: Color; distance: number; fallen: FallenLoad[] }

/** One skeleton and the trees that share it */
export interface TreeKind { name: string; height: number; seed: number; trees: Tree[] }

const up = new Vector3(0, 1, 0)
/** Trees that share one skeleton before another variant is worth its memory */
const treesPerVariant = 12

/** Chooses the skeletons that are needed and places all trees */
export function planForest(area: Area): TreeKind[] {
  const random = createRandom(11)
  const known = [...area.trees, ...pickCloseTrees(area)]
  return Object.entries(treeSpecies).flatMap(([name, species]) => {
    const own = known.filter((tree) => tree[0] === name)
    const sizes = own.map((tree) => pickSize({ species, height: tree[3], random }))
    return species.sizes.flatMap((height, i) => {
      const placed = own.filter((_, k) => sizes[k] === height).map((tree) => placeTree({ area, tree, species, height, random }))
      const variants = Math.min(species.variants, config.trees.mostVariants, Math.ceil(placed.length / treesPerVariant))
      const seed = name.length * 101 + i * 17 + name.charCodeAt(0)
      return Array.from({ length: variants }, (_, variant) => ({ name, height, seed: seed + variant * 1009, trees: placed.filter((_, k) => k % variants === variant) }))
    })
  })
}

/** Nearest modelled size, a little blurred so sizes mix */
function pickSize({ species, height, random }: { species: TreeSpecies; height: number; random: () => number }) {
  const blurred = Math.log(height) + (random() - 0.5) * 0.25
  return species.sizes.reduce((best, size) => (Math.abs(Math.log(size) - blurred) < Math.abs(Math.log(best) - blurred) ? size : best))
}

function placeTree({ area, tree: [, x, z, real, radius, , leanX = 0, leanZ = 0], species, height, random }: { area: Area; tree: AreaTree; species: TreeSpecies; height: number; random: () => number }): Tree {
  const tall = real / height
  const wide = MathUtils.clamp(radius / (species.crownRadius * height), tall * 0.75, tall * 1.4)
  const position = new Vector3(x, groundHeight({ area, x, z }), z)
  const turn = new Quaternion().setFromAxisAngle(up, random() * Math.PI * 2)
  const shade = 0.84 + random() * 0.32
  const warm = 0.92 + random() * 0.18
  const middle = position.clone().add(new Vector3(leanX, 1, leanZ).multiplyScalar(real / 2))
  const reach = Math.hypot(real / 2, species.crownRadius * height * wide) * 1.15
  // a leaning tree is pushed over by its height, so that the crown stays level
  const matrix = new Matrix4().makeShear(0, 0, leanX, leanZ, 0, 0).multiply(new Matrix4().compose(new Vector3(), turn, new Vector3(wide, tall, wide))).setPosition(position)
  return { position, middle, reach, matrix, colour: new Color(shade * warm, shade, shade * 0.95), distance: 0, fallen: config.weather.hasSnow ? planFallenLoads({ area, x, z, radius: species.crownRadius * height * wide, species }) : [] }
}
