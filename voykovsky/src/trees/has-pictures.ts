import { config } from '../config'

/** Whether distant trees are drawn as pictures of themselves */
export function hasPictures() {
  return config.farTrees.isOn && config.trees.isShared
}
