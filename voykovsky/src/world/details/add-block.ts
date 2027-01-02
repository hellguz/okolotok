import { Color } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import type { BlockDetail } from './wall-detail'

/** Rendered parapet, platform or panel */
export function addBlock({ job: { face, layers }, item: { at, y, d, colour, layer = 'plaster' } }: { job: FacadeJob; item: BlockDetail }) {
  face.box({ builder: layers[layer], min: [at[0], y[0], d[0]], max: [at[1], y[1], d[1]], colour: new Color(colour), hasBack: d[0] > 0 })
}
