import { Color } from 'three/webgpu'
import type { Point3, Spot } from '../street/spot'

const sheet = new Color('#c2ab72')
const frame = new Color('#2b3c5e')
const [half, front, back, spring] = [2, 3.4, 0, 2.55]
const steps = 12

/** One arched bay of the walk along the kiosks: yellowed plastic sheet on a blue steel frame; photos 460157705048287 and 3867473766684343, commons 93828794. Its back stands against the kiosks */
export function addBarrelCanopy(spot: Spot) {
  const arch = (w: number, radius: number) => Array.from({ length: steps + 1 }, (_, k): Point3 => [Math.cos((k / steps) * Math.PI) * radius, spring + Math.sin((k / steps) * Math.PI) * radius * 0.78, w])
  const across = [front + 0.25, back - 0.6]
  const skin = (radius: number) => across.map((w) => arch(w, radius))
  spot.skin({ material: 'metal', points: arch(0, half).map((_, k) => skin(half).map((row) => row[k])), colour: sheet })
  spot.skin({ material: 'metal', points: arch(0, half).map((_, k) => skin(half - 0.012).map((row) => row[steps - k])), colour: sheet })
  for (const w of [front + 0.2, (front + back) / 2, back]) {
    const path = arch(w, half - 0.04)
    spot.tube({ material: 'metal', path, radii: path.map(() => 0.028), sides: 6, colour: frame })
  }
  // lattice that closes the front of the arch
  spot.tube({ material: 'metal', path: [[-half, spring, front + 0.2], [half, spring, front + 0.2]], radii: [0.03, 0.03], sides: 6, colour: frame })
  for (const u of [-1.2, -0.6, 0, 0.6, 1.2]) spot.tube({ material: 'metal', path: [[u, spring, front + 0.2], [u, spring + Math.sqrt(1 - (u / half) ** 2) * half * 0.77, front + 0.2]], radii: [0.014, 0.014], sides: 5, colour: frame })
  for (const side of [-1, 1]) {
    spot.tube({ material: 'metal', path: [[side * (half - 0.03), -0.2, front + 0.2], [side * (half - 0.03), spring, front + 0.2]], radii: [0.045, 0.045], sides: 8, colour: frame })
    spot.tube({ material: 'metal', path: [[side * (half - 0.03), spring, back], [side * (half - 0.03), spring, front + 0.2]], radii: [0.03, 0.03], sides: 6, colour: frame })
  }
}
