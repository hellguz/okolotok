import type { Color } from 'three/webgpu'
import type { Spot } from '../street/spot'

/** Heights above the foot of the band: smooth part, teeth, thick part, tops of the blocks on it */
const [smooth, teeth, thick, blocks] = [0.32, 0.45, 0.8, 1.05]
const [toothPitch, toothWide] = [0.3, 0.16]
/** Widths of the blocks at the corners, of the one in the middle and of the corners that hang from the course */
const [corner, middle, hanging] = [0.7, 0.55, 0.85]

/** White band of a tower: teeth and blocks at its foot, white corners under its string course and one block at each corner between them */
export function addHallBand({ spot, base, course, length, colour }: { spot: Spot; base: number; course: number; length: number; colour: Color }) {
  const common = { material: 'paintedPlaster', colour } as const
  spot.box({ ...common, min: [-0.05, base, 0], max: [length + 0.05, base + teeth, 0.05] })
  spot.box({ ...common, min: [-0.1, base + teeth, 0], max: [length + 0.1, base + thick, 0.1] })
  const count = Math.round(length / toothPitch)
  for (let i = 0; i < count; i++) {
    const u = ((i + 0.5) * length) / count
    spot.box({ ...common, min: [u - toothWide / 2, base + smooth, 0.05], max: [u + toothWide / 2, base + teeth, 0.1] })
  }
  for (const [from, to] of [[-0.06, corner], [(length - middle) / 2, (length + middle) / 2], [length - corner, length + 0.06]]) spot.box({ ...common, min: [from, base + thick, 0], max: [to, base + blocks, 0.07] })
  const [low, high] = [base + blocks, course - 0.42]
  for (const [from, side] of [[0, 1], [length, -1]]) {
    const [near, far] = [hanging, 0.6].map((wide) => [from, from + side * wide].sort((a, b) => a - b))
    spot.box({ ...common, min: [near[0], high, 0], max: [near[1], course, 0.06] })
    spot.box({ ...common, min: [far[0], (low + high) / 2 - 0.25, 0], max: [far[1], (low + high) / 2 + 0.25, 0.06] })
  }
}
