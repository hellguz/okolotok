import { Color, Vector3 } from 'three/webgpu'
import { groundHeight } from '../world/ground-height'
import type { SignWall } from '../world/sign-wall'
import type { SignKit } from './sign-kit'

const plaster = new Color('#b9b2a4')
const paving = new Color('#8d8a84')
/** How far the light reaches over the pavement, and into how many pieces it is cut to follow the ground */
const [reach, pieces] = [3.2, 4]

/** Soft light of a lit sign on the wall around it and on the pavement below, without a real light */
export function addSignLight({ kit: { pools, area }, wall: { face, bandDepth, lean }, u, y, w, h, colour, glow }: { kit: SignKit; wall: SignWall; u: number; y: number; w: number; h: number; colour: Color; glow: number }) {
  // a leaning wall is too far above the pavement
  if (lean) return
  const onWall = colour.clone().multiply(plaster).multiplyScalar(glow * 0.7)
  const [x, z, d] = [w / 2 + 0.7, h / 2 + 0.75, bandDepth + 0.012]
  pools.quad(face.point(u - x, y - z, d), face.point(u + x, y - z, d), face.point(u + x, y + z, d), face.point(u - x, y + z, d), [-1, -1, 1, 1], onWall)
  const onGround = colour.clone().multiply(paving).multiplyScalar(glow * 0.45)
  const wide = w / 2 + 1.5
  for (let i = 0; i < pieces; i++) {
    for (let k = 0; k < pieces; k++) {
      const [u0, u1] = [i, i + 1].map((n) => (n / pieces) * 2 - 1)
      const [v0, v1] = [k, k + 1].map((n) => n / pieces)
      const [a, b, c, e] = [[u0, v1], [u1, v1], [u1, v0], [u0, v0]].map(([across, out]) => {
        const p = face.point(u + across * wide, 0, bandDepth + 0.05 + out * reach)
        return new Vector3(p.x, groundHeight({ area, x: p.x, z: p.z }) + 0.03, p.z)
      })
      pools.quad(a, b, c, e, [u0, 0.15 + v1 * 0.85, u1, 0.15 + v0 * 0.85], onGround)
    }
  }
}
