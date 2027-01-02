import { Color } from 'three/webgpu'
import type { Spot } from '../street/spot'

const grey = new Color('#8f979a')
const pale = new Color('#a9afb0')
const dark = new Color('#3a3f42')
const yellow = new Color('#e0b21f')
const porcelain = new Color('#8a4a2f')
const concrete = new Color('#9a968c')
const brick = new Color('#96583f')

/** Transformer box of a village: a steel cabin on concrete blocks with insulators on top, or a brick hut with design 1 */
export function addTransformer({ spot, design }: { spot: Spot; design: number }) {
  const [w, d, high] = design === 1 ? [2.1, 1.7, 4.2] : [1.15, 1, 2.35]
  const low = design === 1 ? 0.25 : 0.45
  if (design === 1) spot.box({ material: 'wornConcrete', min: [-w - 0.06, -0.4, -d - 0.06], max: [w + 0.06, low, d + 0.06], colour: concrete })
  else for (const u of [-0.85, 0.85]) spot.box({ material: 'wornConcrete', min: [u - 0.2, -0.4, -d], max: [u + 0.2, low, d], colour: concrete })
  spot.box({ material: design === 1 ? 'redBrick' : 'metal', min: [-w, low, -d], max: [w, high, d], colour: design === 1 ? brick : grey })
  spot.slab({ material: design === 1 ? 'wornConcrete' : 'metal', outline: [[-w - 0.15, high], [w + 0.15, high], [w + 0.15, high + 0.08], [0, high + 0.24], [-w - 0.15, high + 0.08]], from: -d - 0.15, to: d + 0.15, colour: design === 1 ? concrete : pale })
  const doorTop = Math.min(high - 0.15, 2.35)
  for (const [a, b] of [[-w * 0.86, -0.02], [0.02, w * 0.86]]) {
    spot.box({ material: 'metal', min: [a, low + 0.08, d], max: [b, doorTop, d + 0.03], colour: design === 1 ? grey : pale })
    for (let i = 0; i < 6; i++) spot.box({ material: 'metal', min: [a + 0.12, low + 0.25 + i * 0.06, d + 0.03], max: [b - 0.12, low + 0.275 + i * 0.06, d + 0.045], colour: dark })
    const middle = (a + b) / 2
    spot.slab({ material: 'metal', outline: [[middle - 0.13, doorTop - 0.62], [middle + 0.13, doorTop - 0.62], [middle, doorTop - 0.39]], from: d + 0.03, to: d + 0.036, colour: yellow })
    spot.slab({ material: 'metal', outline: [[middle - 0.015, doorTop - 0.585], [middle + 0.03, doorTop - 0.5], [middle + 0.005, doorTop - 0.5], [middle + 0.02, doorTop - 0.45], [middle - 0.025, doorTop - 0.52], [middle, doorTop - 0.52]], from: d + 0.036, to: d + 0.039, colour: dark })
  }
  spot.box({ material: 'metal', min: [0.06, 1.25, d + 0.03], max: [0.1, 1.4, d + 0.06], colour: dark })
  for (const u of [-0.5, 0, 0.5]) spot.turned({ material: 'metal', at: [u, -d * 0.45], profile: [[high + 0.05, 0.07], [high + 0.28, 0.06], [high + 0.3, 0.1], [high + 0.34, 0.06], [high + 0.4, 0.1], [high + 0.44, 0.06], [high + 0.5, 0.09], [high + 0.56, 0.02], [high + 0.7, 0.015]], sides: 9, colour: porcelain })
}
