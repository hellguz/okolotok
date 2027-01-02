import type { Node } from 'three/webgpu'
import { dFdx, dFdy, float, floor, fract, max, min, pow, select, smoothstep, step, texture, uv, vec2, vec3, vec4 } from 'three/tsl'
import { onlyWhere } from '../rendering/only-where'
import { createDisplayAtlas } from './displays/create-display-atlas'

/** Metres between the glass and the things on show, and how far a display goes on beside its window */
const [depth, beside] = [0.42, 0.35]
/** Metres that one picture of the atlas is wide */
const width = 2.4

/** Display behind a shop window from one picture of the atlas on a plane behind the glass, with the floor it stands on; code counts windowDisplays from 1, 0 is none; w is 0 where the shop behind it shows */
export function createWindowDisplay({ code, size, into, seed }: { code: Node<'float'>; size: Node<'vec2'>; into: Node<'vec3'>; seed: Node<'float'> }) {
  const at = uv().add(into.xy.div(into.z).mul(depth)).toVar()
  const isTall = code.lessThan(4.5)
  // the edges between two pictures must not look like a far away place
  const scale = select(isTall, vec2(0.25 / width, 0.5 / 2.4), vec2(0.25 / width, 0.25 / 1.2))
  const [across, down] = [dFdx(at).mul(scale).toVar(), dFdy(at).mul(scale).toVar()]
  const map = texture(createDisplayAtlas())
  return onlyWhere({
    isOn: true,
    condition: code.greaterThan(0.5),
    make: () => {
      const height = select(isTall, float(2.4), float(1.2))
      const cell = select(isTall, code.sub(1), code.sub(5))
      const column = cell.mod(4)
      const floorOfCell = select(isTall, float(0.5), float(0.25).sub(floor(cell.div(4)).mul(0.25)))
      // no two windows show the same piece, and every other one is turned round
      const moved = at.x.sub(size.x.mul(0.5)).div(width).add(0.5).add(fract(seed.mul(31.7)).sub(0.5).mul(0.7))
      const turned = select(fract(seed.mul(57.1)).greaterThan(0.5), moved, moved.oneMinus())
      const u = fract(turned).clamp(0.004, 0.996)
      const v = at.y.div(height).clamp(0.006, 0.99)
      const picture = map.sample(vec2(column.add(u).mul(0.25), floorOfCell.add(v.mul(select(isTall, float(0.5), float(0.25)))))).grad(across, down).toVar()
      const inside = step(-beside, at.x).mul(step(at.x, size.x.add(beside))).mul(step(at.y, height))
      const cover = picture.a.mul(inside)
      // the canvas holds colours that are already multiplied by their cover
      const wares = picture.rgb.div(pow(max(picture.a, 0.08), 2.2))
      // the front edge of the floor is in the light
      const reach = min(at.y.negate().mul(1.4), 1)
      const ground = vec3(0.5, 0.48, 0.44).mul(smoothstep(0, 0.6, reach).mul(0.38).add(0.62))
      const isGround = at.y.lessThan(0)
      return vec4(select(isGround, ground, wares), select(isGround, float(1), cover))
    },
  })
}
