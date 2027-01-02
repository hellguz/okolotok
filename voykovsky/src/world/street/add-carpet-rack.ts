import { Color } from 'three/webgpu'
import type { Spot } from './spot'

const steel = new Color('#5d6663')
const wood = new Color('#7c6a55')
const [half, depth] = [1.35, 0.95]

/** Rack of a Finnish yard for beating carpets and airing bedclothes: two frames of pipe, wooden bars between them and thin lines on top */
export function addCarpetRack(spot: Spot) {
  for (const u of [-half, half]) {
    spot.tube({ material: 'metal', path: [[u, -0.3, -depth], [u, 1.72, -depth], [u, 1.8, -depth + 0.08], [u, 1.8, depth - 0.08], [u, 1.72, depth], [u, -0.3, depth]], radii: Array.from({ length: 6 }, () => 0.028), colour: steel })
    spot.tube({ material: 'metal', path: [[u, 0.95, -depth], [u, 0.95, depth]], radii: [0.02, 0.02], colour: steel })
  }
  for (const w of [-depth, 0, depth]) spot.tube({ material: 'metal', path: [[-half, w ? 1.12 : 1.8, w], [half, w ? 1.12 : 1.8, w]], radii: [0.045, 0.045], colour: wood })
  for (const w of [-0.66, -0.33, 0.33, 0.66]) spot.tube({ material: 'metal', path: [[-half, 1.8, w], [half, 1.8, w]], radii: [0.009, 0.009], sides: 5, colour: steel })
}
