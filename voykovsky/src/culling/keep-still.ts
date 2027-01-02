import type { Object3D } from 'three/webgpu'

/** For things that never move: their places are worked out once instead of in every picture */
export function keepStill<Still extends Object3D>(object: Still) {
  object.traverse((part) => {
    part.updateMatrix()
    part.matrixAutoUpdate = false
  })
  return object
}
