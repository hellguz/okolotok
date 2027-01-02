import { Color, Vector3 } from 'three/webgpu'
import { config } from '../config'
import type { FacadeJob } from './facade-job'
import { groundHeight } from './ground-height'
import { scatter } from './scatter'

const body = new Color('#55585a')
const paving = new Color('#8d8a84')
/** Old warm bulbs, neutral and cold white LED lamps; which house has which is a guess */
const lights = ['#ffc98a', '#ffe6c4', '#eef4ff'].map((c) => new Color(c))
const [reach, steps] = [4.2, 6]

/** Small lamp above a door with the light it throws on the wall, the step and the ground, painted unless it is a real one; y is the place of the lamp, floor the top of the step and depth its size; canopy is [u0, u1, height at the wall, height in front] of the roof above it */
export function addEntranceLamp({ job, u, y, d, floor, depth, wall, canopy }: { job: FacadeJob; u: number; y: number; d: number; floor: number; depth: number; wall: Color; canopy?: number[] }) {
  const { layers: { metal, entranceLamp, lightPool }, face, area, building, entrances } = job
  const light = lights[Math.floor(scatter(building.id % 9973, 7) * lights.length)]
  face.box({ builder: metal, min: [u - 0.13, y - 0.02, d], max: [u + 0.13, y + 0.1, d + 0.05], colour: body })
  face.box({ builder: entranceLamp, min: [u - 0.11, y - 0.08, d + 0.03], max: [u + 0.11, y + 0.06, d + 0.13], colour: light })
  const { x, z } = face.point(u, y, d + 0.6)
  entrances.push({ x, y, z, height: y - floor, colour: light, canopy: canopy && findCorners({ job, rect: canopy }) })
  if (config.lamps.entrancesShine) return
  const onWall = light.clone().multiply(wall)
  const height = y - floor
  lightPool.quad(face.point(u - 2, floor, d + 0.02), face.point(u + 2, floor, d + 0.02), face.point(u + 2, y + 0.3, d + 0.02), face.point(u - 2, y + 0.3, d + 0.02), [-1, -height / 2.9, 1, 0.12], onWall)
  const onGround = light.clone().multiply(paving)
  if (depth) lightPool.quad(face.point(u - 1.2, floor + 0.01, depth), face.point(u + 1.2, floor + 0.01, depth), face.point(u + 1.2, floor + 0.01, 0), face.point(u - 1.2, floor + 0.01, 0), [-0.4, 0.55, 0.4, 0.3], onGround)
  // the ground is not level, so the light lies on it in small pieces
  for (let i = 0; i < steps; i++) {
    for (let k = 0; k < steps; k++) {
      const [u0, u1] = [i, i + 1].map((n) => (n / steps - 0.5) * 2 * reach)
      const [d0, d1] = [k, k + 1].map((n) => depth + (n / steps) * (reach - depth))
      const [a, b, c, e] = [[u0, d1], [u1, d1], [u1, d0], [u0, d0]].map(([across, out]) => dropToGround({ area, p: face.point(u + across, 0, out) }))
      lightPool.quad(a, b, c, e, [u0 / reach, 0.3 + (d1 / reach) * 0.7, u1 / reach, 0.3 + (d0 / reach) * 0.7], onGround)
    }
  }
}

/** Canopies reach about as far as the step below them; the corners begin inside the wall, so that the recessed door counts too */
function findCorners({ job: { face }, rect: [u0, u1, back, front] }: { job: FacadeJob; rect: number[] }) {
  return [[u0, back, -0.6], [u1, back, -0.6], [u1, front, 1.25], [u0, front, 1.25]].map(([u, y, d]) => face.point(u, y, d))
}

function dropToGround({ area, p: { x, z } }: { area: FacadeJob['area']; p: Vector3 }) {
  return new Vector3(x, groundHeight({ area, x, z }) + 0.035, z)
}
