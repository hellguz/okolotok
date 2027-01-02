import type { Area } from './area'

/** Street drains at the low points of kerbs and yards as [x, z, angle], from scripts/bake-water.py: neither the map nor a photo shows one there, so all of them are guesses by usual practice */
export type DrainData = [number, number, number][]

/** Puts them beside the ones that stand along the kerbs already */
export function addDrains({ area, drains }: { area: Area; drains: DrainData }) {
  for (const [x, z, angle] of drains) area.street.details.push(['drain', x, z, angle])
}
