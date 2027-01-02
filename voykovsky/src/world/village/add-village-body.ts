import type { Vector3 } from 'three/webgpu'
import type { Building } from '../area'
import type { VillageHouse } from './village-house'
import { findRoofPlanes } from './find-roof-planes'
import { planVillageHouse } from './plan-village-house'

/** Closed walls, gables and roof of a village house as plain triangles that only throw shadows */
export function addVillageBody({ triangles, building, village, bottom }: { triangles: number[]; building: Building; village: VillageHouse; bottom: number }) {
  const { parts } = planVillageHouse({ building, village })
  for (const part of parts) {
    const { faces, eavesFace, eaves, form, profile } = part
    faces.forEach((face, side) => {
      const turn = (side - eavesFace + 4) % 4
      const top = eaves + (form === 'lean' && turn === 2 ? profile[1][1] : 0)
      const [a, b, c, d] = [face.point(0, bottom, 0), face.point(face.length, bottom, 0), face.point(face.length, top, 0), face.point(0, top, 0)]
      addTriangles({ triangles, corners: [a, b, c, a, c, d] })
      if (turn % 2 === 0 || form === 'hip') return
      const line = profile.map(([share, height]) => face.point((turn === 1 ? share : 1 - share) * face.length, eaves + height, 0))
      if (turn === 3) line.reverse()
      const low = face.point(face.length / 2, eaves - 0.01, 0)
      line.slice(1).forEach((point, i) => addTriangles({ triangles, corners: [low, point, line[i]] }))
    })
    for (const { corners: [a, b, c, d] } of findRoofPlanes({ part, eavesOut: 0.4, gableOut: 0.3 })) addTriangles({ triangles, corners: d ? [a, b, c, a, c, d] : [a, b, c] })
  }
  return parts
}

function addTriangles({ triangles, corners }: { triangles: number[]; corners: Vector3[] }) {
  for (const { x, y, z } of corners) triangles.push(x, y, z)
}
