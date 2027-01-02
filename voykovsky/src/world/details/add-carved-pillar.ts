import { Color, MathUtils, Vector3 } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import type { CarvedPillarDetail } from './wall-detail'

const sides = 28
const levelStep = 0.12
/** Links of a chain round the pillar, and the thickness of their wire */
const links = 14
const wire = 0.014

/** Pillar carved like an old trunk: winding ridges, sometimes with chains round it */
export function addCarvedPillar({ job: { face, layers: { plaster, metal } }, item: { at, y: [low, high], d, radius, colour, chains = [], chainColour = '#c98a2e' } }: { job: FacadeJob; item: CarvedPillarDetail }) {
  const rows = Math.ceil((high - low) / levelStep)
  const points = Array.from({ length: rows + 1 }, (_, i) => {
    const y = low + ((high - low) * i) / rows
    return Array.from({ length: sides }, (_, k) => pillarSpot({ at, y, d, radius, turn: (k / sides) * Math.PI * 2 }))
  })
  plaster.grid({ points: points.map((row) => row.map((spot) => face.point(spot.x, spot.y, spot.z)).reverse()), colour: new Color(colour), isClosed: true })
  const gold = new Color(chainColour)
  for (const y of chains) for (let i = 0; i < links; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / links) * Math.PI * 2)
    const [from, to] = [a, b].map((turn) => new Vector3(at + Math.cos(turn) * radius * 1.14, y + Math.sin(turn) * 0.09, d + Math.sin(turn) * radius * 1.14))
    // two wires with a gap show a link from the side, every second one lies flat
    const gap = i % 2 ? 0.012 : 0.034
    for (const side of [-1, 1]) metal.tube({ path: [from, to].map((spot) => face.point(spot.x, spot.y + side * gap, spot.z)), radii: [wire, wire], sides: 4, colour: gold })
  }
}

/** Ridges wander round the pillar and cross each other */
function pillarSpot({ at, y, d, radius, turn }: { at: number; y: number; d: number; radius: number; turn: number }) {
  const waves = [Math.sin(turn * 3 + Math.sin(y * 2.6) * 1.7), Math.sin(turn * 2 - Math.sin(y * 1.9 + 1) * 2.1 + 2)]
  const ridge = Math.max(...waves.map((wave) => MathUtils.smoothstep(wave, 0.45, 0.95)))
  const size = radius * (0.88 + 0.16 * ridge)
  return new Vector3(at + Math.cos(turn) * size, y, d + Math.sin(turn) * size)
}
