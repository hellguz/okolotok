import { Color, Vector3 } from 'three/webgpu'
import { letterKey } from '../../materials/letter-key'
import type { MeshBuilder } from '../../geometry/mesh-builder'
import { Face } from '../../geometry/face'
import type { FacadeJob } from '../facade-job'
import type { DiscDetail } from './wall-detail'

const steel = new Color('#8d9092')
const white = new Color('#ffffff')
const sides = 28
const half = 0.04

/** Round light box across the wall on an arm, with letters on both faces */
export function addDisc({ job: { face, layers: { metal, sign }, signs }, item: { at, y, d, radius, text, colour } }: { job: FacadeJob; item: DiscDetail }) {
  const place = signs.get(letterKey(text))
  if (!place) throw new Error(`No letters for ${text}`)
  metal.tube({ path: [face.point(at, y, 0), face.point(at, y, d - radius)], radii: [0.022, 0.022], sides: 6, colour: steel })
  face.box({ builder: metal, min: [at - 0.06, y - 0.09, 0], max: [at + 0.06, y + 0.09, 0.02], colour: steel })
  for (const side of [-1, 1]) {
    const [inner, outer] = [face.point(at + side * half, 0, d - radius), face.point(at + side * half, 0, d + radius)]
    const board = new Face(side > 0 ? { from: outer, to: inner } : { from: inner, to: outer })
    addRound({ builder: metal, board, y, radius, d: 0, colour: new Color(colour) })
    board.panel({ builder: sign, rect: [radius * 0.45, radius * 1.55, y - radius * 0.42, y + radius * 0.42], d: 0.004, uv: place, colour: white })
  }
  const rim = [-half, half].map((u) => ring(radius).map(([along, up]) => face.point(at + u, y + up, d + along)))
  metal.grid({ points: rim, colour: steel, isClosed: true })
}

function addRound({ builder, board, y, radius, d, colour }: { builder: MeshBuilder; board: Face; y: number; radius: number; d: number; colour: Color }) {
  const spots = ring(radius).map(([along, up]): Vector3 => board.point(radius + along, y + up, d))
  const middle = board.point(radius, y, d)
  spots.forEach((spot, i) => builder.triangle(middle, spot, spots[(i + 1) % sides], colour))
}

function ring(radius: number) {
  return Array.from({ length: sides }, (_, i) => [Math.cos((i / sides) * Math.PI * 2) * radius, Math.sin((i / sides) * Math.PI * 2) * radius])
}
