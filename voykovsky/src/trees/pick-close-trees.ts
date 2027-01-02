import type { Area, Beyond } from '../world/area'
import { createRandom } from '../geometry/create-random'
import { isOnFarRoad } from '../world/is-on-far-road'

/** Trees within this distance of the mapped area are seen well enough to need real crowns */
const closeRange = 260
/** Common species of the area by height; which one stands where outside it is not known */
const tall = ['maple', 'linden', 'ash', 'poplar', 'birch', 'linden']
const low = ['maple', 'linden', 'boxelder', 'maple']

/** Trees just beyond the mapped area, in the form of the mapped ones; none where the avenue runs on past the end of the map */
export function pickCloseTrees(area: Area): Area['trees'] {
  const random = createRandom(29)
  return area.beyond.trees.filter((tree) => isCloseTree({ area, tree })).flatMap(([x, z, height, radius]): Area['trees'] => {
    const names = height > 11 ? tall : low
    const name = names[Math.floor(random() * names.length)]
    return isOnFarRoad({ area, x, z }) ? [] : [[name, x, z, height, radius, 0]]
  })
}

export function isCloseTree({ area, tree: [x, z] }: { area: Area; tree: Beyond['trees'][number] }) {
  return Math.max(Math.abs(x) - area.halfX, Math.abs(z) - area.halfZ) < (area.beyond.closeTrees ?? closeRange)
}
