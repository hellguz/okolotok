import { config } from '../config'
import { createRandom } from '../geometry/create-random'
import type { Beyond } from './area'

/** Wide, low clumps of trees between the mapped trees and the haze, which close the horizon; where they stand is a guess */
export function pickTreeLine(): Beyond['trees'] {
  const { trees, treesFrom, treesTo } = config.skyline
  const random = createRandom(53)
  return Array.from({ length: trees }, (): Beyond['trees'][number] => {
    const [turn, reach] = [random() * Math.PI * 2, treesFrom + (treesTo - treesFrom) * random()]
    return [Math.cos(turn) * reach, Math.sin(turn) * reach, 12 + random() * 7, 13 + random() * 15]
  })
}
