import { Color, Vector3 } from 'three/webgpu'
import type { Area } from '../area'
import { floorHeight } from '../floor-height'
import type { StreetParts } from './street-parts'

const weathered = new Color('#85827b')
const sleeperGap = 0.62
const half = { length: 1.3, width: 0.12 }
/** Most of a sleeper lies in the gravel; only its top shows */
const top = 0.005
const up = new Vector3(0, 1, 0)

/** Concrete sleepers under the stretches of a track that lie in ballast; feet are the points of its middle line */
export function addSleepers({ area, parts, feet }: { area: Area; parts: StreetParts; feet: Vector3[] }) {
  const beds = area.street.decks.filter(({ kind }) => kind === 'ballast').map(({ sections }) => sections)
  for (let i = 1; i < feet.length; i++) {
    const [from, to] = [feet[i - 1], feet[i]]
    if (!beds.some((sections) => isBeside({ sections, at: from }))) continue
    const count = Math.max(Math.round(from.distanceTo(to) / sleeperGap), 1)
    const out = new Vector3().subVectors(to, from).setY(0).normalize()
    // this way round the faces look outwards, as the material shows only their front
    const right = up.clone().cross(out)
    for (let k = 0; k < count; k++) {
      const origin = from.clone().lerp(to, k / count)
      origin.setY(floorHeight({ area, x: origin.x, z: origin.z, feet: origin.y }))
      // trams sweep the snow off this material
      parts.at({ material: 'deck', x: origin.x, z: origin.z }).box({ origin, right, out, min: [-half.length, -0.1, -half.width], max: [half.length, top, half.width], colour: weathered })
    }
  }
}

/** Whether a point lies between the edges of a bed */
function isBeside({ sections, at: { x, z } }: { sections: number[][]; at: Vector3 }) {
  return sections.some(([ax, az, bx, bz], i) => {
    const next = sections[i + 1]
    if (!next) return false
    const corners = [[ax, az], [bx, bz], [next[2], next[3]], [next[0], next[1]]]
    const sides = corners.map(([px, pz], k) => {
      const [qx, qz] = corners[(k + 1) % 4]
      return (qx - px) * (z - pz) - (qz - pz) * (x - px)
    })
    return sides.every((side) => side >= 0) || sides.every((side) => side <= 0)
  })
}
