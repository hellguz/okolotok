import type { TramBody } from './tram-type'

/** Place of the bone of a body along the straight tram */
export function findOrigin({ rests, hangs }: TramBody) {
  return rests ? (rests[0] + rests[1]) / 2 : hangs?.at ?? 0
}
