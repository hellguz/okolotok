import type { DepthTexture, Node } from 'three/webgpu'
import { float, ivec2, mix, perspectiveDepthToViewZ, screenUV, textureLoad, textureSize, vec2 } from 'three/tsl'

/** Metres at which two thirds of the most is reached, and that most for things that are not the sky */
const [reach, most] = [120, 0.75]
const skyFrom = 0.999999

/** 0 close by, rising with distance, 1 for the sky. The depth picture is smaller than the screen and shifted a little in every frame, so this undoes the shift and blends the four closest values */
export function findFarShare({ depth, shift, near, far }: { depth: DepthTexture; shift: Node<'vec2'>; near: Node<'float'>; far: Node<'float'> }) {
  const source = textureLoad(depth)
  const size = vec2(textureSize(source))
  const at = screenUV.mul(size).sub(shift).sub(0.5).toVar()
  const corner = at.floor().toVar()
  const part = at.fract().toVar()
  const last = size.sub(1)
  const [a, b, c, d] = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => {
    const value = textureLoad(depth, ivec2(corner.add(vec2(x, y)).clamp(vec2(0), last))).r.toVar()
    const distance = perspectiveDepthToViewZ(value, near, far).negate().div(reach)
    return value.greaterThan(skyFrom).select(float(1), distance.mul(distance).negate().exp().oneMinus().mul(most))
  })
  return mix(mix(a, b, part.x), mix(c, d, part.x), part.y)
}
