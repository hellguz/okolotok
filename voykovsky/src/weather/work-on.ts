import type { Steps } from './steps'

/** Goes on with some work for a few milliseconds; whether it is done */
export function workOn({ steps, patience }: { steps: Steps<void>; patience: number }) {
  const started = performance.now()
  do if (steps.next().done) return true
  while (performance.now() - started < patience)
  return false
}
