import { Color } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import type { StarReliefDetail } from './wall-detail'

const sides = 24
/** Radii as shares of the plaque and heights in metres of the ring around the star */
const ringProfile = [[1, 0], [1, 0.05], [0.93, 0.08], [0.86, 0.05], [0.84, 0.02]]
const [starRadius, notch, starHeight] = [0.7, 0.4, 0.07]

/** Plaster plaque with a raised rim and a five-pointed star whose arms are folded along the middle */
export function addStarRelief({ job: { face, layers }, item: { at, y, radius, colour, layer = 'plaster' } }: { job: FacadeJob; item: StarReliefDetail }) {
  const paint = new Color(colour)
  const builder = layers[layer]
  const spot = (share: number, angle: number, d: number) => face.point(at + Math.sin(angle) * share * radius, y + Math.cos(angle) * share * radius, d)
  const turns = Array.from({ length: sides }, (_, i) => -(i / sides) * Math.PI * 2)
  builder.grid({ points: ringProfile.map(([share, d]) => turns.map((angle) => spot(share, angle, d))), colour: paint, isClosed: true })
  const middle = spot(0, 0, 0.02)
  turns.forEach((angle, i) => builder.triangle(middle, spot(0.84, angle, 0.02), spot(0.84, turns[(i + 1) % sides], 0.02), paint))
  const peak = spot(0, 0, starHeight)
  const tips = Array.from({ length: 10 }, (_, i) => spot(i % 2 ? starRadius * notch : starRadius, -(i / 10) * Math.PI * 2, 0.022))
  tips.forEach((tip, i) => builder.triangle(peak, tip, tips[(i + 1) % 10], paint))
}
