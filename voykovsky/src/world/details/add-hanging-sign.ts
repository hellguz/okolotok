import { Color } from 'three/webgpu'
import { Face } from '../../geometry/face'
import type { FacadeJob } from '../facade-job'
import type { HangingSignDetail } from './wall-detail'

const steel = new Color('#a3a6a8')
const white = new Color('#ffffff')
const ink = new Color('#6474ae')
const red = new Color('#c2202c')
const thickness = 0.05

/** Small board across the wall that can be read from both directions */
export function addHangingSign({ job: { face, layers: { metal, sign }, signs }, item: { at, y: [low, high], d: [near, far], text, colour, top, split } }: { job: FacadeJob; item: HangingSignDetail }) {
  const place = signs.get(text)
  if (!place) throw new Error(`No sign for ${text}`)
  face.box({ builder: metal, min: [at - thickness / 2, low, near], max: [at + thickness / 2, high, far], colour: steel, hasBack: true })
  for (const y of [low + 0.03, high - 0.03]) metal.tube({ path: [face.point(at, y, 0), face.point(at, y, far)], radii: [0.012, 0.012], sides: 4, colour: steel })
  const middle = low + (high - low) * split
  const width = far - near
  for (const side of [-1, 1]) {
    const u = at + (side * thickness) / 2
    const [inner, outer] = [face.point(u, 0, near), face.point(u, 0, far)]
    const board = new Face(side > 0 ? { from: outer, to: inner } : { from: inner, to: outer })
    const edge = 0.015
    board.panel({ builder: metal, rect: [edge, width - edge, middle, high - edge], d: 0.002, uv: [0, 0, 1, 1], colour: new Color(top) })
    board.panel({ builder: metal, rect: [edge, width - edge, low + edge, middle], d: 0.002, uv: [0, 0, 1, 1], colour: new Color(colour) })
    const line = (middle - low) * 0.5
    board.panel({ builder: sign, rect: [edge, width - edge, middle - line, middle - 0.005], d: 0.004, uv: crop(place), colour: white })
    // small print and the arrow to the entrance
    for (const [share, half] of [[0.75, 0.2], [0.6, 0.32], [0.48, 0.28], [0.36, 0.24]]) board.panel({ builder: metal, rect: [width / 2 - half * width, width / 2 + half * width, middle + (high - middle) * share - 0.008, middle + (high - middle) * share + 0.008], d: 0.004, uv: [0, 0, 1, 1], colour: ink })
    const y = low + (middle - low) * 0.4
    const tip = width / 2 + 0.08
    board.panel({ builder: metal, rect: [width / 2 - 0.09, tip - 0.03, y - 0.006, y + 0.006], d: 0.004, uv: [0, 0, 1, 1], colour: red })
    metal.triangle(board.point(tip - 0.04, y - 0.02, 0.004), board.point(tip, y, 0.004), board.point(tip - 0.04, y + 0.02, 0.004), red)
    board.panel({ builder: metal, rect: [width * 0.12, width * 0.88, low + 0.03, low + 0.045], d: 0.004, uv: [0, 0, 1, 1], colour: red })
    board.panel({ builder: metal, rect: [width * 0.14, width * 0.86, middle - line - 0.018, middle - line - 0.006], d: 0.004, uv: [0, 0, 1, 1], colour: new Color('#6b7090') })
  }
}

/** Without the empty margin of the shared sign texture */
function crop([u0, v0, u1, v1]: number[]) {
  const margin = (u1 - u0) * 0.1
  return [u0 + margin, v0, u1 - margin, v1]
}
