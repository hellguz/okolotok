import { Color } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import type { StairsDetail } from './wall-detail'

const nosing = 0.03

/** Concrete steps along a wall, rising with u or falling when isDown is set */
export function addStairs({ job: { face, layers }, item: { at: [from, to], y: [low, high], d, steps, isDown, colour, layer = 'plaster' } }: { job: FacadeJob; item: StairsDetail }) {
  const paint = new Color(colour)
  const [run, rise] = [(to - from) / steps, (high - low) / steps]
  for (let i = 0; i < steps; i++) {
    const start = isDown ? to - (i + 1) * run : from + i * run
    const top = low + (i + 1) * rise
    face.box({ builder: layers[layer], min: [start, low - 0.4, d[0]], max: [start + run, top, d[1]], colour: paint })
    face.box({ builder: layers[layer], min: [start - nosing, top - 0.05, d[0]], max: [start + run + nosing, top + 0.005, d[1] + nosing], colour: paint })
  }
}
