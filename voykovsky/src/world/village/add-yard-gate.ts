import { Color } from 'three/webgpu'
import type { Spot } from '../street/spot'
import type { StreetMaterial } from '../street/street-parts'

const post = new Color('#43342b')
const greyWood = new Color('#857d72')
const steel = new Color('#b0b3b3')
const looks: { material: StreetMaterial; colour: Color; isForged?: boolean; isUpright?: boolean }[] = [
  { material: 'profiledSheet', colour: new Color('#4c3426') },
  { material: 'profiledSheet', colour: new Color('#2f5a40') },
  { material: 'boards', colour: greyWood, isUpright: true },
  { material: 'metal', colour: new Color('#2a2d2f'), isForged: true },
  { material: 'profiledSheet', colour: new Color('#7a2f2a') },
]

/** Gate of two leaves for a car with the wicket beside it, 4.9 m along the fence in all; posts stand at -2.45, 1.25 and 2.45 */
export function addYardGate({ spot, design }: { spot: Spot; design: number }) {
  const { material, colour, isForged, isUpright } = looks[design % looks.length]
  const top = 2.05
  for (const u of [-2.45, 1.25, 2.45]) {
    spot.box({ material: 'metal', min: [u - 0.045, -0.3, -0.045], max: [u + 0.045, top + 0.12, 0.045], colour: post })
    spot.box({ material: 'metal', min: [u - 0.055, top + 0.12, -0.055], max: [u + 0.055, top + 0.14, 0.055], colour: post })
  }
  for (const [a, b] of [[-2.38, -0.62], [-0.58, 1.18], [1.32, 2.38]]) {
    const high = isForged ? 1.35 : top
    for (const y of [0.12, high - 0.03, ...(isForged ? [top - 0.12] : [])]) spot.box({ material: 'metal', min: [a, y, -0.02], max: [b, y + 0.04, 0.02], colour: post })
    for (const u of [a, b - 0.04]) spot.box({ material: 'metal', min: [u, 0.12, -0.02], max: [u + 0.04, top, 0.02], colour: post })
    for (const w of [0.022, -0.022]) {
      const [left, right] = w > 0 ? [a, b] : [b, a]
      spot.quad({ material, corners: isUpright ? [[right, 0.12, w], [right, high, w], [left, high, w], [left, 0.12, w]] : [[left, 0.12, w], [right, 0.12, w], [right, high, w], [left, high, w]], colour })
    }
    if (isForged) addForging({ spot, a, b, low: high, top })
  }
  spot.box({ material: 'metal', min: [1.36, 1, 0.02], max: [1.42, 1.18, 0.05], colour: steel })
  spot.box({ material: 'metal', min: [1.38, 1.1, 0.05], max: [1.5, 1.12, 0.08], colour: steel })
}

/** Bars with spear heads and rings above the closed part */
function addForging({ spot, a, b, low, top }: { spot: Spot; a: number; b: number; low: number; top: number }) {
  const count = Math.round((b - a) / 0.14)
  for (let i = 1; i < count; i++) {
    const u = a + ((b - a) * i) / count
    const end = top + Math.sin((Math.PI * i) / count) * 0.18
    spot.tube({ material: 'metal', path: [[u, low, 0], [u, end, 0], [u, end + 0.02, 0], [u, end + 0.12, 0]], radii: [0.008, 0.008, 0.022, 0.001], sides: 5, colour: post })
    if (i % 2) spot.tube({ material: 'metal', path: Array.from({ length: 9 }, (_, k) => [u + Math.cos((k / 8) * Math.PI * 2) * 0.055, low + 0.16 + Math.sin((k / 8) * Math.PI * 2) * 0.055, 0]), radii: Array.from({ length: 9 }, () => 0.006), sides: 4, colour: post })
  }
}
