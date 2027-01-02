import type { EnvironmentSettings } from '../environment/environment'
import { findDayOfYear } from '../environment/find-day-of-year'
import { local } from '../place/local'
import type { TreeSpecies } from './tree-species'

/** The flowers that a tree carries: how many of its buds are open, and how many flowers have not fallen yet, both 0-1 */
export interface Blossom { open: number; kept: number }

/** Steps from buds to open flowers and from those to none, as every step draws the pictures of a species again */
const steps = 4
/** Share of buds that are open when the first show */
const first = 0.1

/** The flowers of a species at the date of the settings, or nothing outside their weeks, so that the tree then is what it is without this file */
export function findBlossom({ species: { flowers }, settings }: { species: TreeSpecies; settings: EnvironmentSettings }): Blossom | undefined {
  if (!flowers) return undefined
  const today = findDayOfYear(settings)
  // flowers follow the spring of a place as the buds of its leaves do
  const [buds, open, thinning, gone] = flowers.days.map((day) => day + local.leafShift[0])
  if (today < buds || today >= gone) return undefined
  if (today < open) return { open: Math.max(Math.floor(((today - buds) / (open - buds)) * steps) / steps, first), kept: 1 }
  if (today < thinning) return { open: 1, kept: 1 }
  return { open: 1, kept: 1 - (Math.floor(((today - thinning) / (gone - thinning)) * steps) + 1) / (steps + 1) }
}
