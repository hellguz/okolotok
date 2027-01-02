import { renderGroup, uniform } from 'three/tsl'

/** Longest step back in seconds, for the first picture after a pause */
const longestStep = 0.1
let drawnAt = 0

/** The `time` of the picture drawn before this one; unlike time minus deltaTime also right when turns of the screen were left out */
export const previousTime = uniform(0).setGroup(renderGroup).onFrameUpdate(({ time }) => {
  const before = Math.max(drawnAt, time - longestStep)
  drawnAt = time
  return before
})
