import { Color } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import type { BoardDetail } from './wall-detail'

const white = new Color('#ffffff')
const depth = 0.1

/** Flat sign box on the wall */
export function addBoard({ job: { face, layers: { metal, sign }, signs }, item: { at: [a, b], y: [low, high], text, colour, d = 0 } }: { job: FacadeJob; item: BoardDetail }) {
  const place = signs.get(text)
  if (!place) throw new Error(`No sign for ${text}`)
  face.box({ builder: metal, min: [a, low, d], max: [b, high, d + depth], colour: new Color(colour) })
  // letters keep their shape: a label is seven times as wide as high
  const half = Math.min((b - a) / 2, (high - low) * 3.5)
  face.panel({ builder: sign, rect: [(a + b) / 2 - half, (a + b) / 2 + half, (low + high) / 2 - half / 7, (low + high) / 2 + half / 7], d: d + depth + 0.004, uv: place, colour: white })
}
