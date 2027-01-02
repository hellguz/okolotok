import type { TownCounts } from './town-data'
import { loadingSteps } from './loading-steps'

interface Moment { step: number; share: number; isStill: boolean; counts: TownCounts | undefined; files: { arrived: number; asked: number }; detail: string }

/** The line of facts below the title. Files are counted as they arrive; the other numbers grow with the share of their step */
export function describeStep({ step, share, isStill, counts, files, detail }: Moment) {
  if (detail) return `Working on: ${detail}`
  const { name } = loadingSteps[step]
  if (name === 'files') return files.asked > 0 ? `${files.arrived} of ${files.asked} files` : ''
  if (name === 'lawn') return 'Grass in yards and along the streets'
  if (name === 'materials') return 'Brick, plaster, glass and leaves'
  if (name === 'first picture') return 'Almost done'
  if (!counts) return ''
  if (name === 'ground and streets') return `Asphalt, paving and ${counts.tramTracks > 0 ? 'tram tracks' : 'paths'}`
  const [count, things] = {
    'houses': [counts.houses, 'houses'] as const,
    'sky and light': [counts.lamps, 'street lamps'] as const,
    'cars': [counts.cars, 'cars'] as const,
    'trees': [counts.trees, 'trees'] as const,
  }[name]
  if (count === 0) return ''
  return isStill ? `${count} ${things}` : `${Math.round(share * count)} of ${count} ${things}`
}
