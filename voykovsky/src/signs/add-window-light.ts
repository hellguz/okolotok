import { Color, Vector3 } from 'three/webgpu'
import type { MeshBuilder } from '../geometry/mesh-builder'
import type { Area } from '../world/area'
import { groundHeight } from '../world/ground-height'
import type { SignWall } from '../world/sign-wall'
import { joinFronts } from './join-fronts'

/** Neutral lamps of a shop on grey paving */
const light = new Color('#fff0d8').multiply(new Color('#8d8a84')).multiplyScalar(2.6)
/** How far the light of the windows reaches over the pavement and how far past their sides, in metres */
const [reach, spill] = [4.2, 1.3]
const rows = [0, 0.3, 1]
const pieceLength = 3

/** Light that falls from open shops on the pavement in front of them; pickBuilder gives the part for a closing hour */
export function addWindowLight({ area, wall, pickBuilder }: { area: Area; wall: SignWall; pickBuilder: (until: number) => MeshBuilder }) {
  // a leaning wall is too far above the pavement
  if (wall.lean) return
  for (const { u0, u1, until } of joinFronts(wall)) {
    const builder = pickBuilder(until)
    const [middle, half] = [(u0 + u1) / 2, (u1 - u0) / 2 + spill]
    const inner = (half - spill) / half
    const pieces = Math.max(1, Math.ceil((half * 2 * inner) / pieceLength))
    // the light is even along the windows and fades only past their sides
    const stops = [-1, ...Array.from({ length: pieces + 1 }, (_, i) => ((i / pieces) * 2 - 1) * inner), 1]
    for (let i = 1; i < stops.length; i++) {
      const [e0, e1] = [i === 1 ? -1 : 0, i === stops.length - 1 ? 1 : 0]
      for (let k = 1; k < rows.length; k++) {
        const [a, b, c, d] = [[stops[i - 1], rows[k]], [stops[i], rows[k]], [stops[i], rows[k - 1]], [stops[i - 1], rows[k - 1]]].map(([across, out]) => placeOnGround({ area, wall, u: middle + across * half, out: 0.03 + out * reach }))
        builder.quad(a, b, c, d, [e0, 0.1 + rows[k] * 0.9, e1, 0.1 + rows[k - 1] * 0.9], light)
      }
    }
  }
}

function placeOnGround({ area, wall: { face }, u, out }: { area: Area; wall: SignWall; u: number; out: number }) {
  const { x, z } = face.point(u, 0, out)
  return new Vector3(x, groundHeight({ area, x, z }) + 0.035, z)
}
