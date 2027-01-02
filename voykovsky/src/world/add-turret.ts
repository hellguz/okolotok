import { Color, Vector3 } from 'three/webgpu'
import type { BuildingDesign } from './area'
import type { Layers } from './facade-job'

const dark = new Color('#3d3f42')
const white = new Color('#d8d5cc')
const sides = 12
/** Onion outline: height and radius as shares of the drum radius */
const onion = [[0, 0.92], [0.18, 1.06], [0.5, 1.16], [0.85, 1.08], [1.2, 0.84], [1.55, 0.52], [1.9, 0.27], [2.3, 0.12], [2.7, 0.06]]

/** White lantern with arched openings, an onion dome with ribs and a spike with a ball */
export function addTurret({ layers, turret: { x, z, radius, height }, y }: { layers: Layers; turret: NonNullable<BuildingDesign['turrets']>[number]; y: number }) {
  const drum = y + height
  const { plaster, metal } = layers
  plaster.tube({ path: risen({ x, z, heights: [y - 1, y + 0.5, y + 0.52, drum] }), radii: [radius * 1.15, radius * 1.15, radius, radius], sides, colour: white })
  plaster.tube({ path: risen({ x, z, heights: [drum, drum + 0.02, drum + 0.25, drum + 0.26] }), radii: [radius, radius + 0.3, radius + 0.3, radius * 0.85], sides, colour: white })
  const foot = drum + 0.25
  plaster.tube({ path: risen({ x, z, heights: onion.map(([rise]) => foot + rise * radius) }), radii: onion.map(([, share]) => share * radius), sides, colour: white })
  const tip = foot + 2.65 * radius
  metal.tube({ path: risen({ x, z, heights: [tip, tip + 0.15, tip + 0.3, tip + 0.45, tip + 1.3] }), radii: [0.06, 0.17, 0.17, 0.05, 0.02], sides: 6, colour: white })
  for (let i = 0; i < sides; i++) {
    const angle = (i / sides) * Math.PI * 2
    const out = new Vector3(Math.cos(angle), 0, Math.sin(angle))
    const rib = onion.slice(0, 7).map(([rise, share]) => new Vector3(x, foot + rise * radius, z).addScaledVector(out, share * radius))
    plaster.tube({ path: rib, radii: rib.map(() => 0.05), sides: 4, colour: white })
    if (i % 2) continue
    const right = new Vector3(out.z, 0, -out.x)
    const origin = new Vector3(x, y, z)
    metal.box({ origin, right, out, min: [-0.3, height * 0.3, radius * 0.9], max: [0.3, height * 0.82, radius * 1.01], colour: dark, hasBack: false })
    plaster.box({ origin, right, out, min: [-0.42, height * 0.82, radius * 0.9], max: [0.42, height * 0.9, radius * 1.1], colour: white, hasBack: false })
  }
}

function risen({ x, z, heights }: { x: number; z: number; heights: number[] }) {
  return heights.map((height) => new Vector3(x, height, z))
}
