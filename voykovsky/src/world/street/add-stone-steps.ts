import { Color } from 'three/webgpu'
import type { Spot } from './spot'

const concrete = new Color('#a09c93')
const edge = new Color('#8b877f')
const pipe = new Color('#3f4a45')
const half = 1.1
const rise = 0.145
const railHeight = 0.92

/** Flight of concrete steps up a slope, with a pipe rail on both sides; the spot is its foot, seen from below, and design is the count of steps before the point and the depth of one in metres behind it, such as 12.38 */
export function addStoneSteps(spot: Spot, design = 6.36) {
  const count = Math.floor(design)
  const depth = design - count
  for (let i = 0; i < count; i++) {
    const [front, top] = [-i * depth, (i + 1) * rise]
    spot.box({ material: 'plinth', min: [-half, top - rise - 0.5, front - depth - 0.03], max: [half, top, front], colour: concrete })
    spot.box({ material: 'plinth', min: [-half, top - 0.05, front], max: [half, top + 0.002, front + 0.025], colour: edge })
  }
  for (const u of [-half - 0.08, half + 0.08]) addRail({ spot, u, count, depth })
}

function addRail({ spot, u, count, depth }: { spot: Spot; u: number; count: number; depth: number }) {
  const [far, high] = [-count * depth, count * rise]
  for (const lift of [railHeight, railHeight * 0.52]) spot.tube({ material: 'metal', path: [[u, lift, 0.3], [u, lift, 0], [u, high + lift, far], [u, high + lift, far - 0.3]], radii: [0.022, 0.022, 0.022, 0.022], colour: pipe })
  const posts = Math.max(Math.round((count * depth) / 1.5), 1)
  for (let i = 0; i <= posts; i++) spot.tube({ material: 'metal', path: [[u, (high * i) / posts - 0.4, (far * i) / posts], [u, (high * i) / posts + railHeight, (far * i) / posts]], radii: [0.022, 0.022], colour: pipe })
}
