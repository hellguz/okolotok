import type { LandmarkJob } from './landmark-job'

/** Layer and colour behind the name of a finish */
export function pickPaint({ finishes, landmark }: LandmarkJob, name: string) {
  const paint = finishes.get(name)
  if (!paint) throw new Error(`${landmark.id} has no finish ${name}`)
  return paint
}
