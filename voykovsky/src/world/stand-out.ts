import { Face } from '../geometry/face'

/** The same wall moved outwards */
export function standOut({ face, depth }: { face: Face; depth: number }) {
  return new Face({ from: face.point(0, 0, depth), to: face.point(face.length, 0, depth) })
}
