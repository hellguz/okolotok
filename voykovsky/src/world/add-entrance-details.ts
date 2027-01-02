import { Color } from 'three/webgpu'
import type { FacadeJob } from './facade-job'
import { scatter } from './scatter'

const steel = new Color('#a3a5a4')
const dark = new Color('#26282a')
const papers = ['#e4e2da', '#dcd6bd', '#cfd9de', '#e6dfc9'].map((c) => new Color(c))
const boards = ['#4d5f6e', '#8a2f2a', '#5c5f5e'].map((c) => new Color(c))
const plate = new Color('#c9c9c2')

/** Intercom, small plates, a framed notice board and loose papers beside the door of a stairwell; rect is the door */
export function addEntranceDetails({ job: { layers: { metal: builder }, face }, rect: [u0, u1, y0], seed }: { job: FacadeJob; rect: number[]; seed: number }) {
  // on the leaf that stays shut
  face.box({ builder, min: [u0 + 0.22, y0 + 1.2, -0.12], max: [u0 + 0.36, y0 + 1.48, -0.095], colour: steel })
  face.panel({ builder, rect: [u0 + 0.24, u0 + 0.34, y0 + 1.41, y0 + 1.46], d: -0.092, uv: [0, 0, 1, 1], colour: dark })
  for (let i = 0; i < 12; i++) {
    const [u, y] = [u0 + 0.245 + (i % 3) * 0.034, y0 + 1.23 + Math.floor(i / 3) * 0.04]
    face.panel({ builder, rect: [u, u + 0.022, y, y + 0.024], d: -0.092, uv: [0, 0, 1, 1], colour: dark })
  }
  const board = boards[Math.floor(seed * boards.length)]
  const [a, b, low, high] = [u1 + 0.14, u1 + 0.66, y0 + 1.05, y0 + 1.8]
  face.box({ builder, min: [a, low, 0], max: [b, high, 0.04], colour: board })
  face.panel({ builder, rect: [a + 0.04, b - 0.04, low + 0.04, high - 0.04], d: 0.042, uv: [0, 0, 1, 1], colour: plate })
  for (let i = 0; i < 4; i++) {
    const [u, y] = [a + 0.07 + (i % 2) * 0.2, low + 0.07 + Math.floor(i / 2) * 0.32]
    face.panel({ builder, rect: [u, u + 0.15, y, y + 0.2 + scatter(seed, i) * 0.07], d: 0.045 + i * 0.001, uv: [0, 0, 1, 1], colour: papers[i] })
  }
  face.box({ builder, min: [u0 - 0.36, y0 + 1.65, 0], max: [u0 - 0.1, y0 + 1.82, 0.012], colour: steel })
  for (let i = 0; i < 2; i++) if (scatter(seed, i + 7) < 0.6) face.panel({ builder, rect: [u0 - 0.33 + i * 0.03, u0 - 0.16 + i * 0.03, y0 + 1.1 + i * 0.26, y0 + 1.32 + i * 0.26], d: 0.006 + i * 0.001, uv: [0, 0, 1, 1], colour: papers[i + 1] })
}
