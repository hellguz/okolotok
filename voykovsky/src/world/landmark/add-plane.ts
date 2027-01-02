import { Vector3 } from 'three/webgpu'
import type { PlanePiece } from './landmark'
import type { LandmarkJob } from './landmark-job'
import { pickPaint } from './pick-paint'

/** Flat piece of a roof whose tiles lie in rows along its first edge */
export function addPlane({ job, piece: { points, finish } }: { job: LandmarkJob; piece: PlanePiece }) {
  const { builder, colour } = pickPaint(job, finish)
  const corners = points.map(([u, y, d]) => job.face.point(u, y, d))
  const along = corners[1].clone().sub(corners[0]).normalize()
  const normal = new Vector3().crossVectors(along, corners[corners.length - 1].clone().sub(corners[0])).normalize()
  const up = new Vector3().crossVectors(normal, along)
  const uvs = corners.map((corner) => {
    const from = corner.clone().sub(corners[0])
    return [from.dot(along), from.dot(up)]
  })
  for (let i = 2; i < corners.length; i++) builder.triangle(corners[0], corners[i - 1], corners[i], colour, [...uvs[0], ...uvs[i - 1], ...uvs[i]])
}
