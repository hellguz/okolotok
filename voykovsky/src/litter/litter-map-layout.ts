/** The litter map lies in the last layers of the cover tile, because the ground has no room for another picture: across by across squares, each with a rim that repeats its neighbours */
export const litterMapLayout = { firstLayer: 5, across: 2, rim: 1 }
/** Metres to a wall, fence or trunk up to which the map knows the distance; inside houses it is negative */
export const catchReach = 3

/** The layer after it holds how much poplar fluff reaches a place, over the whole area at once */
export const fluffLayer = litterMapLayout.firstLayer + litterMapLayout.across ** 2

/** The next holds the waves of running water and what drifts on it */
export const currentLayer = fluffLayer + 1

/** The last one holds crumbled wet ice and grains of sand */
export const slushLayer = currentLayer + 1

/** All layers of the cover tile */
export const coverLayers = slushLayer + 1
