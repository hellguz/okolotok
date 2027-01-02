import { Color } from 'three/webgpu'
import type { Spot } from './spot'

const wood = new Color('#4b3a2e')
const [halfWidth, halfLength, height] = [1.4, 2.4, 2.45]

/** Dark open roof over a path that runs out of its front. Texts name a pergola and photo 261750362107198 shows a dark frame in this direction; its form is a guess */
export function addPergola(spot: Spot) {
  for (const u of [-halfWidth, halfWidth]) {
    for (const w of [-halfLength + 0.3, 0, halfLength - 0.3]) spot.box({ material: 'metal', min: [u - 0.06, -0.2, w - 0.06], max: [u + 0.06, height, w + 0.06], colour: wood })
    spot.box({ material: 'metal', min: [u - 0.05, height, -halfLength], max: [u + 0.05, height + 0.16, halfLength], colour: wood })
  }
  for (let i = 0; i < 9; i++) {
    const w = -halfLength + 0.1 + (i * (halfLength * 2 - 0.2)) / 8
    spot.box({ material: 'metal', min: [-halfWidth - 0.35, height + 0.16, w - 0.03], max: [halfWidth + 0.35, height + 0.28, w + 0.03], colour: wood })
  }
}
