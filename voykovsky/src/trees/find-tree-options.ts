import { config } from '../config'

/** What the config asks of a leafy tree that is grown beside the page: cards that end where their leaves end, and the level between near and middle, which only shared meshes draw */
export function findTreeOptions() {
  const { fitsCards, closeFrom, isShared } = config.trees
  return { fitsCards, hasClose: isShared && closeFrom > 0 }
}
