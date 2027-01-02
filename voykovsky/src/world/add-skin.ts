import type { Color } from 'three/webgpu'
import type { FacadeJob, Layer } from './facade-job'

/** Wall surface; prefabricated panels are as wide as a bay and as tall as a level */
export function addSkin({ job, skin, rect, colour, width }: { job: FacadeJob; skin: Layer; rect: number[]; colour: Color; width: number }) {
  const { layers, style, face, bottom } = job
  if (rect[1] - rect[0] < 0.005 || rect[3] - rect[2] < 0.005) return
  const [across, up] = skin === 'panel' ? [3.2 / width, 3 / style.floor] : [1, 1]
  face.panel({ builder: layers[skin], rect, uv: [rect[0] * across, (rect[2] - bottom) * up, rect[1] * across, (rect[3] - bottom) * up], colour })
}
