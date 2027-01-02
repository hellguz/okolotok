import { Color } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import type { BalustradeDetail } from './wall-detail'

const pitch = 0.27
const sides = 8
/** Heights of base and hand rail and radius of the posts as shares of their height */
const [foot, rail] = [0.14, 0.17]
const profile = [[0, 0.11], [0.08, 0.11], [0.1, 0.07], [0.3, 0.125], [0.42, 0.11], [0.75, 0.055], [0.88, 0.06], [0.9, 0.1], [1, 0.1]]

/** Stone rail on turned posts between a base and a hand rail */
export function addBalustrade({ job: { face, layers }, item: { at: [from, to], y: [low, high], d: [near, far], colour, layer = 'plaster' } }: { job: FacadeJob; item: BalustradeDetail }) {
  const paint = new Color(colour)
  const builder = layers[layer]
  const height = high - low
  const [bottom, top] = [low + height * foot, high - height * rail]
  face.box({ builder, min: [from, low, near], max: [to, bottom, far], colour: paint, hasBack: true })
  face.box({ builder, min: [from, top, near - 0.03], max: [to, high, far + 0.05], colour: paint, hasBack: true })
  const count = Math.max(Math.round((to - from) / pitch), 1)
  const middle = (near + far) / 2
  const angles = Array.from({ length: sides }, (_, i) => -(i / sides) * Math.PI * 2)
  for (let i = 0; i < count; i++) {
    const u = from + ((i + 0.5) * (to - from)) / count
    builder.grid({ points: profile.map(([share, radius]) => angles.map((angle) => face.point(u + Math.cos(angle) * radius * (top - bottom), bottom + share * (top - bottom), middle + Math.sin(angle) * radius * (top - bottom)))), colour: paint, isClosed: true })
  }
}
