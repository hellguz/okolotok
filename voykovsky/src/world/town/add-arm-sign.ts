import { Color, Vector3 } from 'three/webgpu'
import { Face } from '../../geometry/face'
import type { TownJob } from './town-job'

const iron = new Color('#2a2b2a')
const gold = new Color('#d9b765')
/** Reach of the arm, board from and to that distance, and height of the board */
const [reach, near, far, high] = [1.02, 0.2, 0.98, 0.42]
const scroll = 9

/** Wrought-iron arm with a scroll and a board that hangs across the pavement; the text can be read from both sides */
export function addArmSign({ job: { face, layers: { metal, sign } }, u, y, place, colour }: { job: TownJob; u: number; y: number; place: number[]; colour: Color }) {
  metal.tube({ path: [face.point(u, y + 0.34, 0), face.point(u, y + 0.34, reach)], radii: [0.018, 0.014], sides: 6, colour: iron })
  const curl = Array.from({ length: scroll }, (_, i) => {
    const turn = (i / (scroll - 1)) * Math.PI * 1.5
    const size = 0.17 - i * 0.012
    return face.point(u, y + 0.52 + Math.sin(turn - Math.PI / 2) * size, 0.24 + Math.cos(turn - Math.PI / 2) * size)
  })
  metal.tube({ path: [face.point(u, y + 0.75, 0.01), ...curl.toReversed()], radii: Array.from({ length: scroll + 1 }, () => 0.011), sides: 4, colour: iron })
  for (const d of [near + 0.1, far - 0.1]) metal.tube({ path: [face.point(u, y + 0.34, d), face.point(u, y + 0.24, d)], radii: [0.007, 0.007], sides: 4, colour: iron })
  const [low, top] = [y + 0.24 - high, y + 0.24]
  face.box({ builder: metal, min: [u - 0.018, low, near], max: [u + 0.018, top, far], colour, hasBack: true })
  const margin = (place[2] - place[0]) * 0.12
  const uv = [place[0] + margin, place[1], place[2] - margin, place[3]]
  for (const side of [-1, 1]) {
    const [inner, outer]: Vector3[] = [near, far].map((d) => face.point(u + side * 0.018, 0, d))
    const board = new Face(side > 0 ? { from: outer, to: inner } : { from: inner, to: outer })
    const width = far - near
    for (const [a, b] of [[low + 0.03, low + 0.045], [top - 0.045, top - 0.03]]) board.panel({ builder: metal, rect: [0.03, width - 0.03, a, b], d: 0.003, uv: [0, 0, 1, 1], colour: gold })
    board.panel({ builder: sign, rect: [0.03, width - 0.03, (low + top) / 2 - 0.085, (low + top) / 2 + 0.085], d: 0.004, uv, colour: gold })
  }
}
