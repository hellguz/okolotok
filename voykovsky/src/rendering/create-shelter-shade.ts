import type { Node } from 'three/webgpu'
import { cross, exp, float, Fn, mix, smoothstep } from 'three/tsl'
import { shelterReach, type Traces } from '../world/traces'

/** How dark it gets where a roof hides the whole sky, as a power of e */
const depth = 1.75

/** How far houses that hide the sky make a small roof count for more, because it covers part of what they leave */
const fromHouses = 0.4

/** Share of the light from the surroundings that canopies, balconies and other small roofs leave to what is below them: exact for a flat shape that sends none itself (Lambert's formula for polygons); open is the share of the sky that houses leave */
export function createShelterShade({ traces: { shelters }, open, position, normal }: { traces: Traces; open: Node<'float'>; position: Node<'vec3'>; normal: Node<'vec3'> }): Node<'float'> {
  const shade = Fn(([spot, facing, space]: [Node<'vec3'>, Node<'vec3'>, Node<'float'>]) => {
    const left = float(1).toVar()
    // walls see only half a sky, so the same roof takes more of it
    const sky = facing.y.mul(0.5).add(0.5).max(0.3).mul(mix(float(1), space.max(0.25), fromHouses)).toVar()
    shelters.visit((read) => {
      const corners = [0, 1, 2, 3].map((part) => read(part).xyz.sub(spot).toVar())
      const middle = corners[0].add(corners[2]).mul(0.5)
      const across = cross(corners[2].sub(corners[0]), corners[3].sub(corners[1])).normalize()
      const above = middle.dot(across).mul(across.y.sign())
      const low = corners[0].min(corners[1]).min(corners[2]).min(corners[3])
      const high = corners[0].max(corners[1]).max(corners[2]).max(corners[3])
      const beside = low.xz.max(high.xz.negate()).max(0).length()
      const near = smoothstep(0.01, 0.06, above).mul(smoothstep(shelterReach.side, 0.4, beside)).mul(smoothstep(shelterReach.down, 2.4, low.y))
      const rays = corners.map((corner) => corner.normalize().toVar())
      const sum = rays.map((ray, i) => edgeShare({ a: ray, b: rays[(i + 1) % 4], facing })).reduce((all, one) => all.add(one), float(0))
      // what a roof hides still sends some light itself, so the dark never ends in a flat black
      left.mulAssign(exp(sum.abs().div(Math.PI * 2).div(sky).mul(near).mul(-depth)))
    }, spot)
    return left
  })
  // a function of its own: inside the light nodes three.js takes the loop for dead code and leaves it out
  shade.setLayout({ name: 'shelterShade', type: 'float', inputs: [{ name: 'spot', type: 'vec3' }, { name: 'facing', type: 'vec3' }, { name: 'space', type: 'float' }] })
  return shade(position, normal, open)
}

function edgeShare({ a, b, facing }: Record<'a' | 'b' | 'facing', Node<'vec3'>>): Node<'float'> {
  const side = cross(a, b).toVar()
  const length = side.length().max(1e-4)
  return a.dot(b).clamp(-0.9999, 0.9999).acos().div(length).mul(side.dot(facing))
}
