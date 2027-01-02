import { Color } from 'three/webgpu'
import type { Spot } from './spot'

const concrete = new Color('#a5a198')
const cap = new Color('#8f8b83')
const dark = new Color('#26282a')
const pipe = new Color('#3f4a45')
const [half, reach, wall] = [0.7, 2, 0.16]

/** Concrete walls around the way down to a cellar door at the foot of a house, with a dark well between them and a pipe rail on top; the front of the spot is where one goes in */
export function addCellarSlope(spot: Spot) {
  for (const side of [-1, 1]) {
    const [from, to] = [side * half, side * (half + wall)].sort((a, b) => a - b)
    spot.box({ material: 'plinth', min: [from, -0.6, -reach], max: [to, 0.42, reach], colour: concrete })
    spot.box({ material: 'plinth', min: [from - 0.02, 0.42, -reach], max: [to + 0.02, 0.47, reach], colour: cap })
    const u = (from + to) / 2
    for (const y of [0.95, 1.35]) spot.tube({ material: 'metal', path: [[u, y, -reach + 0.1], [u, y, reach - 0.1]], radii: [0.02, 0.02], colour: pipe })
    for (const w of [-reach + 0.1, 0, reach - 0.1]) spot.tube({ material: 'metal', path: [[u, 0.4, w], [u, 1.35, w]], radii: [0.02, 0.02], colour: pipe })
  }
  spot.box({ material: 'plinth', min: [-half - wall, -0.6, -reach - wall], max: [half + wall, 0.42, -reach], colour: concrete })
  spot.quad({ material: 'plinth', corners: [[-half, 0.05, reach], [half, 0.05, reach], [half, 0.03, -reach], [-half, 0.03, -reach]], colour: dark })
}
