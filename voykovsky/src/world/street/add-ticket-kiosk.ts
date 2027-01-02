import { Color } from 'three/webgpu'
import type { Spot } from './spot'

const grey = new Color('#4b5152')
const panel = new Color('#3c4243')
const light = new Color('#6d7374')
const glass = new Color('#2a3337')
const half = 1.25
/** Counter, top of the panes and top of the wall above the pavement */
const [sill, head, high] = [1.02, 2.2, 2.55]
/** Reach and height of the three rings of the flared roof edge */
const rims = [[0.06, 0.1], [0.16, 0.12], [0.26, 0.1]]

/** Dark grey ticket kiosk, glazed on three sides between round corner posts under a flared roof (photo 125728952975802, 2020-09-27); the strip behind its front pane comes from the sign data */
export function addTicketKiosk(spot: Spot) {
  spot.box({ material: 'metal', min: [-half, -0.3, -half], max: [half, sill, half], colour: panel })
  spot.box({ material: 'darkGlass', min: [-half + 0.03, sill, -half + 0.03], max: [half - 0.03, head, half - 0.03], colour: glass })
  spot.box({ material: 'metal', min: [-half, head, -half], max: [half, high, half], colour: light })
  spot.box({ material: 'metal', min: [-half - 0.05, sill - 0.05, -half - 0.05], max: [half + 0.05, sill + 0.01, half + 0.05], colour: grey })
  spot.box({ material: 'metal', min: [-half, sill, -half - 0.01], max: [half, head, -half + 0.05], colour: panel })
  for (const x of [-half, half]) for (const z of [-half, half]) addPost({ spot, x, z })
  let y = high
  for (const [reach, height] of rims) {
    spot.box({ material: 'metal', min: [-half - reach, y, -half - reach], max: [half + reach, y + height, half + reach], colour: grey })
    y += height
  }
}

/** Eight-sided corner post, made of two boxes */
function addPost({ spot, x, z }: { spot: Spot; x: number; z: number }) {
  for (const [a, b] of [[0.1, 0.055], [0.055, 0.1]]) spot.box({ material: 'metal', min: [x - a, -0.3, z - b], max: [x + a, high, z + b], colour: grey })
}
