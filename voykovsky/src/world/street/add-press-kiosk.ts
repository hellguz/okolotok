import { Color } from 'three/webgpu'
import { addMagazineRacks } from './add-magazine-racks'
import type { Spot } from './spot'

const white = new Color('#d6d8d6')
const joint = new Color('#9ea3a4')
const dark = new Color('#33383b')
const steel = new Color('#a9adae')
const [half, deep, high] = [1.6, 1.1, 2.95]
const slat = 0.115

/** White metal newsagent: a slatted closed part on the left, a glazed corner full of magazines on the right; the letters on its roof edge come from the sign data (photo 2021-04-28 at 4 к1) */
export function addPressKiosk(spot: Spot) {
  spot.box({ material: 'metal', min: [-half, -0.2, -deep], max: [half, high - 0.3, deep], colour: white })
  spot.box({ material: 'metal', min: [-half - 0.03, -0.2, -deep - 0.03], max: [half + 0.03, 0.12, deep + 0.03], colour: joint })
  // fascia, roof rim and the dark box of the air conditioner
  spot.box({ material: 'metal', min: [-half - 0.12, high - 0.34, -deep - 0.12], max: [half + 0.12, high - 0.04, deep + 0.28], colour: white })
  spot.box({ material: 'metal', min: [-half - 0.15, high - 0.04, -deep - 0.15], max: [half + 0.15, high, deep + 0.31], colour: steel })
  spot.box({ material: 'metal', min: [0.55, high, -0.75], max: [1.25, high + 0.42, -0.1], colour: dark })
  addSlats({ spot, from: -half + 0.08, to: -0.12 })
  addMagazineRacks({ spot, from: 0.02, to: half - 0.06, low: 0.62, high: 2.42, depth: deep })
  // sales window with its counter
  spot.box({ material: 'metal', min: [0.02, 0.54, deep], max: [half - 0.02, 0.6, deep + 0.26], colour: steel })
  for (const u of [-0.06, half - 0.03]) spot.box({ material: 'metal', min: [u - 0.035, 0.12, deep], max: [u + 0.035, high - 0.34, deep + 0.07], colour: white })
  spot.quad({ material: 'darkGlass', corners: [[half + 0.012, 0.62, deep - 0.06], [half + 0.012, 0.62, -0.1], [half + 0.012, 2.42, -0.1], [half + 0.012, 2.42, deep - 0.06]], colour: dark })
}

/** Horizontal slats of a closed shutter, each with a dark joint below it */
function addSlats({ spot, from, to }: { spot: Spot; from: number; to: number }) {
  spot.box({ material: 'metal', min: [from, 0.2, deep], max: [to, 2.55, deep + 0.012], colour: joint })
  for (let y = 0.215; y < 2.5; y += slat) spot.box({ material: 'metal', min: [from, y, deep + 0.012], max: [to, y + slat - 0.016, deep + 0.034], colour: white })
}
