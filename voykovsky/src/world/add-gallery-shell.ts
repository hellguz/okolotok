import type { Color } from 'three/webgpu'
import { Face } from '../geometry/face'
import { addWindowUnit } from './add-window-unit'
import type { FacadeJob } from './facade-job'
import { groundAt } from './ground-at'

/** Flat roof and glazed ends of a row of shops that stands out before the wall */
export function addGalleryShell({ job, depth, top, roof, plinth, frame }: { job: FacadeJob; depth: number; top: number; roof: Color; plinth: Color; frame: Color }) {
  const { face, layers } = job
  face.box({ builder: layers.roofMetal, min: [-0.05, top - 0.02, 0], max: [face.length + 0.05, top + 0.1, depth + 0.25], colour: roof })
  for (const side of [0, 1]) {
    const [near, far] = [0, depth].map((d) => face.point(face.length * side, 0, d))
    const cheek = side ? new Face({ from: far, to: near }) : new Face({ from: near, to: far })
    const low = groundAt(job, face.length * side)
    cheek.panel({ builder: layers.plaster, rect: [0, depth, low - 0.6, low + 0.5], uv: [0, 0, depth, 1], colour: plinth })
    addWindowUnit({ layers, face: cheek, rect: [0, depth, low + 0.5, top], d: -0.05, type: 'shopfront', age: 'steel', room: 'shop', seed: 0.1, colour: frame })
  }
}
