import type { Node } from 'three/webgpu'
import { dFdx, dFdy, float, floor, fract, int, mix, sin, smoothstep, texture, vec2 } from 'three/tsl'
import type { Environment } from '../environment/environment'

/** A tile of the snow that never shows the same piece twice side by side: winding regions about as wide as the tile each lay it at their own place and run into each other where the snow is highest. Two reads instead of one; uv is in widths of the tile. After Inigo Quilez, texture repetition, technique 3. Call it where neighbouring pixels are drawn as well, see whereSeen */
export function readWithoutRepeat({ environment, uv, layer }: { environment: Environment; uv: Node<'vec2'>; layer: Node<'int'> | number }) {
  const at = uv.toVar()
  const [across, down] = [dFdx(at).toVar(), dFdy(at).toVar()]
  const winding = sin(at.x.mul(1.3).add(sin(at.y.mul(0.9)).mul(1.7))).add(sin(at.y.mul(1.1).add(sin(at.x.mul(0.8).add(2)).mul(1.3))))
  const region = winding.mul(1.1).add(at.x.mul(0.31)).add(at.y.mul(0.23)).toVar()
  const index = floor(region).toVar()
  const depth = typeof layer === 'number' ? int(layer) : layer
  const [one, other] = [index, index.add(1)].map((own) => texture(environment.cover.tile, at.add(sin(vec2(3, 7).mul(own)))).depth(depth).grad(across, down).toVar())
  return mix(one, other, smoothstep(float(0.3), float(0.7), fract(region).sub(one.r.sub(other.r).mul(0.3))))
}
