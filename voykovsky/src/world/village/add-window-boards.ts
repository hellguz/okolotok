import type { Color } from 'three/webgpu'
import type { WallJob } from './village-house'
import { addCutBoard } from './add-cut-board'

const [side, out] = [0.13, 0.05]

/** Boards around a window of a wooden house: plain ones, or carved ones with a crown, an apron and ears, as Russian villages have them */
export function addWindowBoards({ job, hole: [u0, u1, y0, y1], isCarved, colour, inlay }: { job: WallJob; hole: number[]; isCarved: boolean; colour: Color; inlay: Color }) {
  const { face, layers: { boards, metal } } = job
  const [a, b] = [u0 - side, u1 + side]
  for (const [from, to] of [[a, u0 + 0.01], [u1 - 0.01, b]]) face.box({ builder: boards, min: [from, y0 - 0.06, 0], max: [to, y1 + 0.1, out], colour })
  face.box({ builder: boards, min: [a - 0.03, y0 - 0.12, 0], max: [b + 0.03, y0 - 0.01, out + 0.03], colour })
  face.box({ builder: boards, min: [a, y1 - 0.01, 0], max: [b, y1 + 0.12, out + 0.004], colour })
  if (!isCarved) return
  const middle = (u0 + u1) / 2
  const half = (b - a) / 2
  addCutBoard({ builder: boards, face, middle: [middle, y1 + 0.16], outline: findCrown({ middle, half, foot: y1 + 0.11 }), front: out, colour })
  face.box({ builder: boards, min: [a - 0.07, y1 + 0.1, 0], max: [b + 0.07, y1 + 0.145, out + 0.06], colour })
  addCutBoard({ builder: boards, face, middle: [middle, y0 - 0.17], outline: findApron({ middle, half, top: y0 - 0.11 }), front: out - 0.01, colour })
  metal.isFine = true
  // painted carving: a sun in the crown, diamonds down the sides and on the apron
  addSun({ job, at: [middle, y1 + 0.17], radius: half * 0.34, colour: inlay })
  for (const u of [u0 - side / 2, u1 + side / 2]) for (const share of [0.12, 0.5, 0.88]) addDiamond({ job, at: [u, y0 + (y1 - y0) * share], size: [0.032, 0.085], front: out + 0.012, colour: inlay })
  for (const share of [-0.55, 0, 0.55]) addDiamond({ job, at: [middle + half * share, y0 - 0.17], size: [0.07, 0.03], front: out + 0.004, colour: inlay })
  metal.isFine = false
}

/** Rises to a round middle between two curls */
function findCrown({ middle, half, foot }: { middle: number; half: number; foot: number }) {
  const line = [[1, 0], [1.04, 0.09], [0.96, 0.15], [0.86, 0.12], [0.76, 0.13], [0.62, 0.2], [0.5, 0.21], [0.42, 0.27], [0.28, 0.34], [0.12, 0.38], [0, 0.42]]
  return [...line.map(([u, y]) => [middle + u * half, foot + y]), ...line.slice(0, -1).reverse().map(([u, y]) => [middle - u * half, foot + y])]
}

/** Scalloped lower edge, deepest in the middle */
function findApron({ middle, half, top }: { middle: number; half: number; top: number }) {
  const waves = 6
  const low = Array.from({ length: waves * 2 + 1 }, (_, i) => {
    const t = i / (waves * 2) * 2 - 1
    return [middle + t * half, top - 0.07 - (1 - Math.abs(t)) * 0.06 - (i % 2) * 0.045]
  })
  return [...low, [middle + half, top], [middle - half, top]]
}

function addSun({ job, at: [u, y], radius, colour }: { job: WallJob; at: number[]; radius: number; colour: Color }) {
  const rays = 7
  for (let i = 0; i < rays; i++) {
    const turn = (Math.PI * (i + 0.5)) / rays
    const [c, s] = [Math.cos(turn), Math.sin(turn)]
    const [near, far, wide] = [radius * 0.3, radius, radius * 0.1]
    const { face, layers: { metal } } = job
    metal.triangle(face.point(u + c * near, y + s * near * 0.8, out + 0.004), face.point(u + c * far + s * wide, y + (s * far - c * wide) * 0.8, out + 0.004), face.point(u + c * far - s * wide, y + (s * far + c * wide) * 0.8, out + 0.004), colour, [0, 0, 0.1, 0, 0, 0.1])
  }
}

function addDiamond({ job: { face, layers: { metal } }, at: [u, y], size: [w, h], front, colour }: { job: WallJob; at: number[]; size: number[]; front: number; colour: Color }) {
  metal.quad(face.point(u, y - h, front), face.point(u + w, y, front), face.point(u, y + h, front), face.point(u - w, y, front), [0, 0, 0.1, 0.1], colour)
}
