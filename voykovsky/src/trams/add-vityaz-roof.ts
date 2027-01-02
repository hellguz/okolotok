import { Vector3 } from 'three/webgpu'
import { findBone } from './find-bone'
import type { TramKit } from './tram-kit'
import { vityazShape } from './vityaz-shape'

const { heights: { roof } } = vityazShape

/** Flat roof between the fairings and the boxes on it: air conditioning and electrical gear. Which box stands where is a guess, no photo from here shows the roof */
export function addVityazRoof({ kit: { parts, bones, isNear }, bone, from, to, boxes }: { kit: TramKit; bone: string; from: number; to: number; boxes: { at: number; length: number; width: number; height: number }[] }) {
  parts.use({ bone: findBone({ bones, name: bone }), paint: 'roof' })
  parts.flat({ corners: [new Vector3(from, roof, -1.15), new Vector3(to, roof, -1.15), new Vector3(to, roof, 1.15), new Vector3(from, roof, 1.15)], normal: new Vector3(0, 1, 0) })
  for (const { at, length, width, height } of boxes) {
    parts.use({ paint: 'roofBox' })
    parts.box({ min: [at - length / 2, roof + 0.04, -width / 2], max: [at + length / 2, roof + height, width / 2], bevel: 0.025 })
    if (!isNear) continue
    parts.use({ paint: 'grille' })
    const slats = Math.floor((length - 0.3) / 0.12)
    for (let i = 0; i < slats; i++) {
      const x = at - length / 2 + 0.2 + i * 0.12
      parts.box({ min: [x, roof + height, -width * 0.36], max: [x + 0.06, roof + height + 0.006, width * 0.36] })
    }
  }
}
