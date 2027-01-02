import type { Node } from 'three/webgpu'
import { smoothstep, vec3 } from 'three/tsl'

/** Salt that dries on asphalt where few wheels run */
export const saltColour = vec3(0.36, 0.365, 0.37)
/** Most of the asphalt that salt hides, and the share of it that wheels wipe off */
const [most, wiped] = [0.5, 0.75]

/** Share of the bare asphalt of a road that dried salt turns pale, in patches; clear is from find-road-clear.ts, wear from find-road-wear.ts, broad and fine are the pictures of drifts and of snow */
export function findSaltFilm({ clear, wear, broad, fine }: { clear: Node<'float'>; wear: Node<'float'>; broad: Node<'vec4'>; fine: Node<'vec4'> }) {
  return clear.mul(wear.clamp().mul(-wiped).add(1)).mul(smoothstep(0.25, 0.75, broad.a.mul(0.5).add(fine.a.mul(0.5)))).mul(most)
}
