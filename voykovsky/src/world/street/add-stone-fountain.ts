import { Color } from 'three/webgpu'
import type { Point3, Spot } from './spot'

const stone = new Color('#a89c86')
const wetStone = new Color('#6f6858')
const bronze = new Color('#3b3a2e')
const water = new Color('#ffffff')
const [radius, wall, rim, level] = [1.45, 0.2, 0.72, 0.56]
const spouts = 4

/** Small fountain of a town square: basin, pillar with a ball and four spouts. Design 0 has a round basin, 1 one with eight sides; water runs in season only */
export function addStoneFountain({ spot, design }: { spot: Spot; design: number }) {
  const sides = design === 1 ? 8 : 40
  const inner = radius - wall
  const basin: [number, number][] = [[-0.15, radius + 0.28], [0.1, radius + 0.28], [0.12, radius + 0.24], [0.12, radius], [0.24, radius], [0.28, radius - 0.05], [rim - 0.14, radius - 0.05], [rim - 0.1, radius + 0.02], [rim - 0.03, radius + 0.04], [rim, radius + 0.01], [rim, inner - 0.02], [rim - 0.03, inner - 0.04], [rim - 0.08, inner]]
  addTurned({ spot, sides, profile: basin, colour: stone })
  addTurned({ spot, sides, profile: [[rim - 0.08, inner], [0.16, inner - 0.02], [0.14, 0.24]], colour: wetStone })
  addTurned({ spot, sides, profile: [[level, inner + 0.01], [level + 0.001, 0.2]], colour: water, material: 'pool' })
  addTurned({ spot, sides: 8, profile: [[0.1, 0.33], [0.72, 0.33], [0.78, 0.27], [0.84, 0.23], [1.62, 0.19], [1.66, 0.25], [1.72, 0.29], [1.8, 0.29], [1.84, 0.2], [1.9, 0.11]], colour: stone })
  spot.round({ material: 'plinth', profile: Array.from({ length: 10 }, (_, i): [number, number] => [2.08 - Math.cos((i / 9) * Math.PI) * 0.2, Math.max(Math.sin((i / 9) * Math.PI) * 0.2, 0.002)]), sides: 20, colour: stone })
  for (let i = 0; i < spouts; i++) addSpout({ spot, angle: ((i + 0.5) / spouts) * Math.PI * 2 })
}

function addSpout({ spot, angle }: { spot: Spot; angle: number }) {
  const at = (reach: number, y: number): Point3 => [Math.sin(angle) * reach, y, Math.cos(angle) * reach]
  spot.tube({ material: 'metal', path: [at(0.16, 1.3), at(0.23, 1.3), at(0.235, 1.3)], radii: [0.075, 0.07, 0.02], sides: 10, colour: bronze })
  spot.tube({ material: 'metal', path: [at(0.22, 1.3), at(0.36, 1.33), at(0.46, 1.31), at(0.5, 1.27)], radii: [0.024, 0.02, 0.018, 0.02], sides: 7, colour: bronze })
  const fall = Array.from({ length: 7 }, (_, i) => at(0.5 + (i / 6) * 0.32, 1.27 - (i / 6) ** 1.8 * (1.27 - level)))
  spot.tube({ material: 'jet', path: fall, radii: fall.map((_, i) => 0.016 - i * 0.001), sides: 6, colour: water })
}

/** Turned stone with crisp edges between its profile pieces and a smooth round, or flat sides when there are few */
function addTurned({ spot, sides, profile, colour, material = 'plinth' }: { spot: Spot; sides: number; profile: [number, number][]; colour: Color; material?: 'plinth' | 'pool' }) {
  if (sides > 12) return profile.slice(1).forEach((end, i) => spot.round({ material, profile: [profile[i], end], sides, colour }))
  for (let i = 1; i < profile.length; i++) for (let k = 0; k < sides; k++) {
    const [low, high] = [profile[i - 1], profile[i]].map(([y, reach]) => [k - 0.5, k + 0.5].map((side): Point3 => [Math.sin((side / sides) * Math.PI * 2) * reach, y, Math.cos((side / sides) * Math.PI * 2) * reach]))
    spot.quad({ material, corners: [low[0], low[1], high[1], high[0]], colour })
  }
}
