import { Color } from 'three/webgpu'
import { Face } from '../../geometry/face'
import { addWindowUnit } from '../add-window-unit'
import type { FacadeJob } from '../facade-job'
import { scatter } from '../scatter'
import type { GlazingDetail } from './wall-detail'

const roofSheet = new Color('#6f7375')

/** Windows on the parapet of a balcony, in front and on both sides, under a sheet roof */
export function addGlazing({ job: { face, layers }, item: { at: [a, b], y: [low, high], d, age, panes, sidePanes, colour, roof } }: { job: FacadeJob; item: GlazingDetail }) {
  const seed = scatter(Math.round(a * 10) + Math.round(low * 7), 3)
  const frame = colour ? new Color(colour) : undefined
  addWindowUnit({ layers, face, rect: [a, b, low, high], d: d - 0.05, type: 'balcony', age, room: 'balcony', seed, colour: frame, panes: panes ? [panes, 1] : undefined })
  for (const [from, to] of [[face.point(a, 0, 0), face.point(a, 0, d)], [face.point(b, 0, d), face.point(b, 0, 0)]]) {
    addWindowUnit({ layers, face: new Face({ from, to }), rect: [0, d, low, high], d: -0.05, type: 'balcony', age, room: 'balcony', seed, colour: frame, panes: sidePanes ? [sidePanes, 1] : undefined })
  }
  face.box({ builder: layers.roofMetal, min: [a - 0.08, high, 0], max: [b + 0.08, high + 0.07, d + 0.1], colour: roof ? new Color(roof) : roofSheet, hasBack: true })
}
