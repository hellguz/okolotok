import { Color } from 'three/webgpu'
import { Face } from '../geometry/face'
import type { Portal } from './area'
import type { FacadeJob } from './facade-job'
import { groundAt } from './ground-at'

const plinthColour = new Color('#6b5046')

/** Porch block with a balustrade on its flat roof; returns the job for the wall that forms its front */
export function addPortalBlock({ job, at, block: { width, height, depth } }: { job: FacadeJob; at: number; block: NonNullable<Portal['block']> }): FacadeJob {
  const { layers: { tile, plaster }, face, side, building, accent } = job
  const u = face.length * at
  const [u0, u1] = [u - width / 2, u + width / 2]
  const ground = groundAt(job, u)
  const top = ground + height
  face.box({ builder: tile, min: [u0, ground + 0.45, 0], max: [u1, top, depth], colour: new Color(side?.base ?? side?.wall ?? building.wall) })
  face.box({ builder: plaster, min: [u0 - 0.05, ground - 0.8, 0], max: [u1 + 0.05, ground + 0.45, depth + 0.05], colour: plinthColour })
  face.box({ builder: plaster, min: [u0 - 0.2, top, 0], max: [u1 + 0.2, top + 0.3, depth + 0.25], colour: accent })
  const front = new Face({ from: face.point(0, 0, depth), to: face.point(face.length, 0, depth) })
  const flanks = [new Face({ from: face.point(u0, 0, 0), to: face.point(u0, 0, depth) }), new Face({ from: face.point(u1, 0, depth), to: face.point(u1, 0, 0) })]
  addBalustrade({ job: { ...job, face: front }, from: u0, to: u1, y: top + 0.3 })
  for (const flank of flanks) addBalustrade({ job: { ...job, face: flank }, from: 0, to: depth, y: top + 0.3 })
  return { ...job, face: front }
}

function addBalustrade({ job: { layers: { plaster: builder }, face, accent: colour }, from, to, y }: { job: FacadeJob; from: number; to: number; y: number }) {
  const count = Math.round((to - from) / 0.3)
  for (let i = 0; i <= count; i++) {
    const u = from + ((to - from) * i) / count
    const half = i % 8 === 0 || i === count ? 0.16 : 0.06
    face.box({ builder, min: [u - half, y, -0.25], max: [u + half, y + 0.8, -0.05], colour, hasBack: true })
  }
  face.box({ builder, min: [from, y + 0.8, -0.3], max: [to, y + 0.95, 0], colour, hasBack: true })
}
