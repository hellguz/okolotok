import { MathUtils } from 'three/webgpu'
import type { EnvironmentSettings } from '../environment/environment'
import { findDayOfYear } from '../environment/find-day-of-year'
import { local } from '../place/local'
import { findBlossom, type Blossom } from './find-blossom'
import type { TreeSpecies } from './tree-species'

/** How many of the summer leaves a tree carries, their size and how far they have turned yellow, all 0-1; bare is 1 without any leaves. blossom is only there in the weeks in which a species flowers */
export interface Foliage { share: number; size: number; yellow: number; bare: number; blossom?: Blossom }

/** Steps between bare and full, as every step draws the leaves of a species again */
const steps = 8
/** Leaves in the opening buds against grown ones, and the share of leaves out on the first days */
const budding = { size: 0.3, share: 0.8 }
/** Share of the autumn in which leaves turn before they begin to fall */
const colouring = 0.35
const summer: Foliage = { share: 1, size: 1, yellow: 0, bare: 0 }
const winter: Foliage = { share: 0, size: 1, yellow: 0, bare: 1 }

/** State of the leaves of a species at the date of the settings, or as chosen there; conifers stay green */
export function findFoliage({ species, settings }: { species: TreeSpecies; settings: EnvironmentSettings }): Foliage {
  const { leafDays } = species
  if (!leafDays || settings.leaves === 'full') return summer
  if (settings.leaves === 'none') return winter
  if (settings.leaves === 'opening') return open(0.3)
  const blossom = findBlossom({ species, settings })
  const leaves = findLeaves({ leafDays, settings })
  return blossom && leaves.share > 0 ? { ...leaves, blossom } : leaves
}

function findLeaves({ leafDays, settings }: { leafDays: NonNullable<TreeSpecies['leafDays']>; settings: EnvironmentSettings }): Foliage {
  const today = findDayOfYear(settings)
  const [buds, grown, turning, bare] = leafDays.map((day, i) => day + local.leafShift[i])
  if (today < buds || today >= bare) return winter
  if (today < grown) return open((today - buds) / (grown - buds))
  if (today < turning) return summer
  return fall((today - turning) / (bare - turning))
}

/** All states the leaves of a species can have with leaves on */
export function listFoliage({ leafDays }: TreeSpecies): Foliage[] {
  if (!leafDays) return [summer]
  return [summer, ...Array.from({ length: steps }, (_, i) => [open((i + 1) / steps), fall(i / steps)]).flat()]
}

function open(progress: number): Foliage {
  const grown = Math.max(Math.ceil(progress * steps), 1) / steps
  return { share: MathUtils.lerp(budding.share, 1, grown), size: MathUtils.lerp(budding.size, 1, grown), yellow: 0, bare: 1 - grown }
}

function fall(progress: number): Foliage {
  const passed = Math.floor(progress * steps) / steps
  const share = 1 - Math.max(passed - colouring, 0) / (1 - colouring)
  return { share, size: 1, yellow: Math.min(passed / colouring, 1), bare: 1 - share }
}
