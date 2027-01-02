import type { Steps } from './weather/steps'

/** Milliseconds of work after which the next picture gets its turn */
const patience = 5
/** Milliseconds after which the work goes on without a picture */
const longestWait = 250

/** Goes through work that pauses after every small piece, a few milliseconds at a time with a picture in between, so that the page never stands still for it; resolves to what the work returns */
export async function workInTurns<Result>(steps: Steps<Result>) {
  for (;;) {
    const started = performance.now()
    do {
      const step = steps.next()
      if (step.done) return step.value
    } while (performance.now() - started < patience)
    await afterPicture()
  }
}

/** Resolves in a turn of its own once the next picture is drawn, or a little later in a hidden page, which draws none */
function afterPicture() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => setTimeout(resolve))
    setTimeout(resolve, longestWait)
  })
}
