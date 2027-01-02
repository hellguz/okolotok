import { Color } from 'three/webgpu'
import { Face } from '../geometry/face'
import { addBracket } from './add-bracket'
import { addSatelliteDish } from './add-satellite-dish'
import { addWindowUnit } from './add-window-unit'
import type { FacadeJob } from './facade-job'
import type { WindowAge } from './plan-window'
import { addParapetDirt } from './weathering/add-parapet-dirt'
import { addSlabDirt } from './weathering/add-slab-dirt'

const cement = new Color('#b5b1a7')
const depth = 1
const balconyAges = ['white', 'white', 'wood', 'steel', 'white', 'brown'] satisfies WindowAge[]

/** Slab, parapet and, where the residents have closed it, glazing; share is how many of a stack are closed */
export function addBalcony({ job, u, y, half, share, hasBalusters }: { job: FacadeJob; u: number; y: number; half: number; share: number; hasBalusters: boolean }) {
  const { layers, style, face, random, side, accent, traces } = job
  traces.addShelter([face.point(u - half, y - 0.14, 0), face.point(u + half, y - 0.14, 0), face.point(u + half, y - 0.14, depth), face.point(u - half, y - 0.14, depth)])
  addSlabDirt({ job, from: u - half, to: u + half, y, d: depth })
  const paints = side?.balconies
  const colour = paints ? new Color(paints[Math.floor(random() * paints.length)]) : job.parapet
  if (side?.brackets) for (const at of [-0.62, 0.62]) addBracket({ builder: layers.plaster, face, u: u + half * at, y: y - 0.14, size: [0.24, 0.75, depth * 0.8], colour: side.base ? new Color(side.base) : accent })
  face.box({ builder: layers.plaster, min: [u - half, y - 0.14, 0], max: [u + half, y + 0.02, depth], colour: cement })
  if (hasBalusters) return addBalustrade({ job, u, y, half })
  addParapetDirt({ job, from: u - half, to: u + half, y: y + 1.05, d: depth })
  const builder = layers[job.building.finish?.balconySkin ?? 'metal']
  face.box({ builder, min: [u - half, y, depth - 0.05], max: [u + half, y + 1.05, depth], colour, hasBack: true })
  for (const edge of [u - half, u + half - 0.05]) face.box({ builder, min: [edge, y, 0], max: [edge + 0.05, y + 1.05, depth - 0.05], colour })
  if (random() > share) {
    const dish = random()
    if (dish < 0.1) addSatelliteDish({ builder: layers.metal, face, u: u + (dish < 0.05 ? -0.6 : 0.6) * half, y: y + 1.35, d: depth + 0.25, radius: 0.36 })
    return
  }
  const roof = y + style.floor - 0.16
  const seed = random()
  const age = balconyAges[Math.floor(seed * balconyAges.length)]
  addWindowUnit({ layers, face, rect: [u - half, u + half, y + 1.05, roof], d: depth - 0.04, type: 'balcony', age, room: 'balcony', seed })
  for (const end of [-1, 1]) {
    const [near, far] = [face.point(u + half * end, 0, 0), face.point(u + half * end, 0, depth - 0.02)]
    const cheek = end > 0 ? new Face({ from: far, to: near }) : new Face({ from: near, to: far })
    addWindowUnit({ layers, face: cheek, rect: [0, depth - 0.02, y + 1.05, roof], d: -0.02, type: 'balcony', age, room: 'balcony', seed })
  }
}

function addBalustrade({ job, u, y, half }: { job: FacadeJob; u: number; y: number; half: number }) {
  const { layers: { plaster: builder }, face, accent: colour } = job
  const pitch = (half * 2 - 0.12) / 10
  for (let i = 0; i <= 10; i++) {
    const start = u - half + i * pitch
    face.box({ builder, min: [start, y, depth - 0.14], max: [start + 0.12, y + 0.9, depth - 0.02], colour, hasBack: true })
  }
  face.box({ builder, min: [u - half - 0.03, y + 0.9, depth - 0.2], max: [u + half + 0.03, y + 1.02, depth + 0.03], colour, hasBack: true })
  for (const side of [u - half, u + half - 0.08]) face.box({ builder, min: [side, y, 0], max: [side + 0.08, y + 1, depth - 0.1], colour })
}
