import type TAAUNode from 'three/addons/tsl/display/TAAUNode.js'
import { lightFade } from './light-fade'

/** Lets temporal upscaling go on with the picture it has collected when the number of drawn pixels changes; three.js 0.188 starts again from one blurred frame, which shows as a flash of softness */
export function keepHistory(upscaler: TAAUNode) {
  const reprojection = Reflect.get(upscaler, '_reprojection')
  const isResized = reprojection.needsHistoryReset.bind(reprojection)
  const update = reprojection.update.bind(reprojection)
  // after a jump of the light the old picture shows another hour, and starting again is right
  const isEmpty = () => lightFade.hasJumped || reprojection.previousDepthNode.value.image.width <= 1
  reprojection.needsHistoryReset = isEmpty
  // the depth of the last frame still has to follow the new size
  reprojection.update = (renderer: unknown) => {
    reprojection.needsHistoryReset = isResized
    update(renderer)
    reprojection.needsHistoryReset = isEmpty
  }
}
