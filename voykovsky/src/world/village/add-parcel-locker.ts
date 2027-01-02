import { Color } from 'three/webgpu'
import type { Spot } from '../street/spot'

const body = new Color('#c8ccce')
const doors = [new Color('#d9dcdc'), new Color('#cfd4d6')]
const band = new Color('#2f7f86')
const dark = new Color('#23282b')

/** Parcel machine: doors of three sizes around a screen, under a small roof */
export function addParcelLocker({ spot }: { spot: Spot }) {
  const [w, d, top] = [1.6, 0.32, 2.1]
  spot.box({ material: 'wornConcrete', min: [-w - 0.1, -0.2, -d - 0.1], max: [w + 0.1, 0.06, d + 0.25], colour: body })
  spot.box({ material: 'metal', min: [-w, 0.06, -d], max: [w, top, d], colour: body })
  spot.box({ material: 'metal', min: [-w - 0.08, top, -d - 0.05], max: [w + 0.08, top + 0.26, d + 0.42], colour: band })
  const columns = 7
  const wide = (w * 2 - 0.08) / columns
  for (let i = 0; i < columns; i++) {
    const u = -w + 0.04 + i * wide
    if (i === 3) {
      spot.box({ material: 'metal', min: [u + 0.01, 0.1, d], max: [u + wide - 0.01, top - 0.04, d + 0.015], colour: band })
      spot.quad({ material: 'darkGlass', corners: [[u + 0.05, 1.2, d + 0.018], [u + wide - 0.05, 1.2, d + 0.018], [u + wide - 0.05, 1.62, d + 0.018], [u + 0.05, 1.62, d + 0.018]], colour: dark })
      spot.box({ material: 'metal', min: [u + 0.12, 0.98, d + 0.015], max: [u + wide - 0.12, 1.08, d + 0.03], colour: dark })
      continue
    }
    const rows = [5, 8, 6][i % 3]
    const high = (top - 0.14) / rows
    for (let k = 0; k < rows; k++) {
      spot.box({ material: 'metal', min: [u + 0.008, 0.1 + k * high + 0.006, d], max: [u + wide - 0.008, 0.1 + (k + 1) * high - 0.006, d + 0.014], colour: doors[(i + k) % 2] })
      spot.box({ material: 'metal', min: [u + wide - 0.06, 0.1 + (k + 0.5) * high - 0.02, d + 0.014], max: [u + wide - 0.035, 0.1 + (k + 0.5) * high + 0.02, d + 0.018], colour: dark })
    }
  }
}
