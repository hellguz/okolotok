import { config } from '../config'
import { readMarks } from './read-marks'
import type { WeatherStores } from './weather-stores'

/** Load by metres of snow on a branch: a usual snowfall brings most of it, the rest takes much more snow */
const loadByDepth: [number, number][] = [[0.003, 0], [0.03, 0.45], [0.055, 0.8], [0.2, 1]]

/** Snow that has fallen on branches and not melted, 0-1, and the limit from which they dump it. Boughs that once dumped theirs stay bare until new snow falls, so the limit holds what the past did */
export function findBranchLoad({ depths, branchLimit }: Pick<WeatherStores, 'branchLimit'> & { depths: { branch: number } }) {
  return { load: config.weather.hasSnow ? readMarks(loadByDepth, depths.branch) : 0, limit: branchLimit }
}
