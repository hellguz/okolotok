/** Milliseconds after which the start goes on without a frame */
const longestWait = 250

/** Resolves with the next frame, or a little later in a hidden page, which gets none */
export function nextFrame() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve())
    setTimeout(resolve, longestWait)
  })
}
