import { Color, Vector3 } from 'three/webgpu'
import type { Area } from '../area'
import { groundHeight } from '../ground-height'
import type { StreetParts } from '../street/street-parts'
import { layPath } from './lay-path'
import type { Railway } from './railway'
import { sweepProfile } from './sweep-profile'

/** Crushed granite, brown with the rust of brakes and rails (Commons 201594813) */
const stone = new Color('#5f4d3f')
/** Between the rails oil and rust have darkened it, most of all on side tracks */
const stained = { main: new Color('#4c3c31'), side: new Color('#463a31') }
const betweenRails = 0.79
/** The foot of the slope reaches a little into the soil */
const sunk = 0.04

/** Gravel under all tracks with sloping shoulders */
export function addBallast({ area, railway: { bed, ballast: { corners, triangles }, tracks }, parts }: { area: Area; railway: Railway; parts: StreetParts }) {
  const points: Vector3[] = []
  for (let i = 0; i < corners.length; i += 3) {
    const [x, z, share] = [corners[i], corners[i + 1], corners[i + 2]]
    points.push(new Vector3(x, groundHeight({ area, x, z }) + share * (bed + sunk) - sunk, z))
  }
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = [points[triangles[i]], points[triangles[i + 1]], points[triangles[i + 2]]]
    parts.at({ material: 'gravel', x: a.x, z: a.z }).triangle(a, b, c, stone)
  }
  for (const { points: line, isMain } of tracks) {
    // the edges of the stained strip lie under the rails
    const path = layPath({ area, points: line, lift: bed + (isMain ? 0.008 : 0.004) })
    sweepProfile({ builder: parts.at({ material: 'gravel', x: path[0].x, z: path[0].z }), path, outline: [[-betweenRails, 0], [betweenRails, 0]], colours: [isMain ? stained.main : stained.side] })
  }
}
