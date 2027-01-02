import { treeSpecies } from '../trees/tree-species'
import type { Area, Point2 } from '../world/area'
import type { LeafKind } from './leaf-kinds'

/** A crown that drops leaves: place, radius and how many leaves it has against a maple */
interface Crown { x: number; z: number; radius: number; amount: number; kind: LeafKind }

/** What decides where fallen leaves lie: the crowns, houses, and lines and round things that stop them */
export interface LitterSources { halfX: number; halfZ: number; crowns: Crown[]; houses: Point2[][][]; lines: Point2[][]; trunks: { x: number; z: number; radius: number }[]; poplars: { x: number; z: number; radius: number; amount: number }[]; kerbs: Point2[][]; cars: Point2[][]; dips: { x: number; z: number; radius: number }[] }

/** Leaves of a crown against those of a maple of the same width; the others have none worth raking */
const amounts: Record<string, number> = { maple: 1, linden: 0.95, birch: 0.7, ash: 0.6, poplar: 0.9, 'topped-poplar': 0.5, boxelder: 0.8, chestnut: 1, 'red-maple': 0.9, 'bird-cherry': 0.6, apple: 0.6, 'street-cherry': 0.6, 'lombardy-poplar': 0.7, shrub: 0.45, larch: 0.25 }
const kinds: Record<string, LeafKind> = { maple: 'maple', 'red-maple': 'maple', chestnut: 'maple', linden: 'heart', poplar: 'heart', 'topped-poplar': 'heart', 'lombardy-poplar': 'heart' }

/** Fluff of the trees that shed it */
const fluffy: Record<string, number> = { poplar: 0.8, 'topped-poplar': 0.25 }

/** Metres around drains and pieces of speed bumps in which leaves collect */
const dipRadius: Record<string, number> = { drain: 0.7, bump: 0.9 }

/** The few parts of the area that the litter map needs, small enough to be handed to a background task */
export function findLitterSources({ area, footprints }: { area: Area; footprints: Point2[][] }): LitterSources {
  const crowns = area.trees.flatMap(([name, x, z, , radius]) => (amounts[name] ? [{ x, z, radius, amount: amounts[name], kind: kinds[name] ?? 'small' }] : []))
  const trunks = area.trees.flatMap(([name, x, z, height]) => {
    const species = treeSpecies[name]
    return species.stems > 1 ? [] : [{ x, z, radius: species.trunkRadius * Math.pow(height / species.height, 1.15) }]
  })
  // tall ones shed the most, and pruned ones hardly bloom
  const poplars = area.trees.flatMap(([name, x, z, height, radius]) => (name in fluffy ? [{ x, z, radius, amount: (fluffy[name] * height) / 25 }] : []))
  const replaced = new Set(area.street.replaced)
  const houses = area.buildings.filter((_, index) => !replaced.has(index)).map(({ rings }) => rings.map(({ points }) => points))
  const lines = [...area.street.barriers.filter(({ onDeck }) => !onDeck).map(({ points }) => points), ...area.street.hedges]
  // water carries them to the drains, and they stay before and behind speed bumps
  const dips = area.street.details.flatMap(([kind, x, z]) => (kind in dipRadius ? [{ x, z, radius: dipRadius[kind] }] : []))
  return { halfX: area.halfX, halfZ: area.halfZ, crowns, houses, lines, trunks, poplars, kerbs: area.curbs, cars: footprints, dips }
}
