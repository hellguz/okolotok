import { Background } from '../background/background'
import type { Environment } from '../environment/environment'
import { Forest } from '../trees/forest'
import { planForest } from '../trees/plan-forest'
import type { Area } from '../world/area'
import { isNear, type Circle } from './is-near'
import type { LazyTextures } from './lazy-textures'

/** The trees in the circles; all of the area are planned first, so that each keeps its shape */
export async function growTrees({ area, circles, textures, environment }: { area: Area; circles: Circle[]; textures: LazyTextures; environment: Environment }) {
  const kinds = planForest(area).map((kind) => ({ ...kind, trees: kind.trees.filter(({ position: { x, z } }) => isNear({ circles, points: [[x, z]] })) })).filter(({ trees }) => trees.length > 0)
  const background = new Background()
  const grown = await Promise.all(kinds.map(({ name, height, seed }) => background.run('tree', { name, height, seed })))
  const forest = new Forest({ kinds, grown, growing: kinds.map(() => undefined), background, textures: textures.sets, environment, prepare: () => Promise.resolve(), onRedrawn: () => undefined })
  await forest.showFirstSeason()
  return forest
}
