import { Color, MathUtils, Vector3 } from 'three/webgpu'
import type { TreeBuffers } from './create-tree-buffers'
import { findButtress } from './find-buttress'
import type { Limb } from './mesh-tree'
import type { TreeSpecies } from './tree-species'

const up = new Vector3(0, 1, 0)
const twigBark = new Color('#4a3b33')

/** Tubes along the limbs, with so many sides per limb order and only every so many of their rings. The colour attribute of wood is its bark tint; the last value 1 marks wood for the joined levels */
export function addLimbs({ buffers, limbs, species, sides, skipRings, height }: { buffers: TreeBuffers; limbs: Limb[]; species: TreeSpecies; sides: number[]; skipRings: number; height: number }) {
  const { positions, normals, uvs, colours, indices } = buffers
  const bark = new Color(species.barkColour)
  // pale birch bark turns brown on thin limbs
  const upper = new Color(species.upperBark ?? species.barkColour)
  const thin = species.barkMarks > 0 ? bark.clone().lerp(twigBark, 0.8) : upper
  for (const { points, radii, order } of limbs) {
    const count = sides[order]
    if (count === 0) continue
    const girth = radii[0] * Math.PI * 2
    const repeats = Math.max(1, Math.round(girth / species.barkSize))
    // thin limbs squeeze the scan sideways, but less so lengthways
    const tile = Math.max(girth / repeats, species.barkSize * 0.4)
    const rings = points.map((_, i) => i).filter((i) => i % skipRings === 0 || i === points.length - 1)
    let length = 0
    for (let ring = 0; ring < rings.length; ring++) {
      const i = rings[ring]
      const [before, after] = [Math.max(i - 1, 0), Math.min(i + 1, points.length - 1)]
      const heading = points[after].clone().sub(points[before])
      // light shows the swelling of a trunk only if its normals follow it
      const slope = order === 0 ? (radii[after] - radii[before]) / heading.length() : 0
      heading.normalize()
      const side = Math.abs(heading.y) > 0.9 ? new Vector3(1, 0, 0).cross(heading).normalize() : heading.clone().cross(up).normalize()
      const other = heading.clone().cross(side)
      if (ring > 0) length += points[i].distanceTo(points[rings[ring - 1]])
      const tint = order > 0 ? thin : bark.clone().lerp(upper, MathUtils.smoothstep(points[i].y / height, 0.28, 0.5))
      const start = positions.length / 3
      for (let k = 0; k <= count; k++) {
        const angle = (k / count) * Math.PI * 2
        const n = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(other, Math.sin(angle))
        const ridge = order === 0 ? findButtress({ angle, height: points[i].y, radius: species.trunkRadius }) : { swell: 1, turn: 0 }
        const radius = radii[i] * ridge.swell
        const around = other.clone().multiplyScalar(Math.cos(angle)).addScaledVector(side, -Math.sin(angle))
        const normal = n.clone().addScaledVector(around, -ridge.turn / ridge.swell).addScaledVector(heading, -slope).normalize()
        positions.push(points[i].x + n.x * radius, points[i].y + n.y * radius, points[i].z + n.z * radius)
        normals.push(normal.x, normal.y, normal.z)
        uvs.push((k / count) * repeats, length / tile)
        colours.push(tint.r, tint.g, tint.b, 1)
        if (ring === rings.length - 1 || k === count) continue
        indices.push(start + k, start + k + 1, start + k + count + 1, start + k + 1, start + k + count + 2, start + k + count + 1)
      }
    }
  }
}
