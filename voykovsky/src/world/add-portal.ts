import { Color } from 'three/webgpu'
import type { Portal } from './area'
import type { FacadeJob } from './facade-job'
import { addEntranceLamp } from './add-entrance-lamp'
import { addPortalBlock } from './add-portal-block'
import { groundAt } from './ground-at'
import { addWindowUnit } from './add-window-unit'

const granite = new Color('#6d5a52')
const leaf = new Color('#4a2c24')
const dark = new Color('#23262a')
const concrete = new Color('#a9a69e')

/** Emphasised entrance standing on a blank piece of wall */
export function addPortal({ job: wallJob, portal: { at, width, height, kind, colour, block } }: { job: FacadeJob; portal: Portal }) {
  const job = block ? addPortalBlock({ job: wallJob, at, block }) : wallJob
  const { layers, face, accent } = job
  const { plaster, metal, stone } = layers
  const u = face.length * at
  const half = width / 2
  const ground = groundAt(job, u)
  const top = ground + height
  if (kind === 'canopy') {
    face.box({ builder: metal, min: [u - 1, ground, 0.02], max: [u + 1, ground + 2.5, 0.09], colour: dark })
    face.box({ builder: plaster, min: [u - half, top - 0.35, 0], max: [u + half, top, 2.6], colour: accent })
    for (const side of [-1, 1]) face.box({ builder: plaster, min: [u + side * (half - 0.4) - 0.15, ground - 0.5, 2], max: [u + side * (half - 0.4) + 0.15, top - 0.35, 2.3], colour: accent, hasBack: true })
    face.box({ builder: plaster, min: [u - half, ground - 0.6, 0], max: [u + half, ground + 0.12, 2.6], colour: concrete })
    return
  }
  const frame = colour ? new Color(colour) : kind === 'granite' ? granite : accent
  const builder = kind === 'granite' ? stone : plaster
  const isArch = kind === 'arch'
  const spring = isArch ? top - half : top - 0.6
  const doorTop = Math.min(ground + 2.7, spring)
  metal.quad(face.point(u - half + 0.3, ground, 0.05), face.point(u + half - 0.3, ground, 0.05), face.point(u + half - 0.3, spring, 0.05), face.point(u - half + 0.3, spring, 0.05), [0, 0, width, height], dark)
  for (const side of [-1, 1]) {
    face.box({ builder: metal, min: [u + (side < 0 ? -0.95 : 0.02), ground + 0.12, 0.05], max: [u + (side < 0 ? -0.02 : 0.95), doorTop - 0.1, 0.1], colour: leaf })
    const centre = u + side * (half - 0.18)
    const out = kind === 'columns' ? 0.9 : 0.35
    face.box({ builder, min: [centre - 0.22, ground - 0.6, 0], max: [centre + 0.22, spring, out - (kind === 'columns' ? 0.55 : 0)], colour: frame })
    if (kind === 'columns') plaster.tube({ path: [ground - 0.2, ground + 0.25, ground + 0.3, spring - 0.2, spring - 0.15, spring].map((y) => face.point(centre, y, out - 0.25)), radii: [0.27, 0.27, 0.2, 0.17, 0.25, 0.25], sides: 10, colour: frame })
  }
  if (spring - doorTop > 0.6) addWindowUnit({ layers, face, rect: [u - half + 0.4, u + half - 0.4, doorTop + 0.12, spring], d: 0.07, type: 'plain', age: 'brown', room: 'stairs', seed: at })
  face.box({ builder: metal, min: [u - half + 0.3, doorTop, 0.05], max: [u + half - 0.3, doorTop + 0.12, 0.14], colour: frame })
  face.box({ builder: plaster, min: [u - half, ground - 0.6, 0], max: [u + half, ground + 0.12, 1.2], colour: concrete })
  addEntranceLamp({ job, u, y: doorTop + 0.3, d: 0.12, floor: ground + 0.12, depth: 1.2, wall: frame })
  if (isArch) return addArchRing({ job, u, half, spring, colour: frame })
  face.box({ builder, min: [u - half - 0.15, spring, 0], max: [u + half + 0.15, spring + 0.45, kind === 'columns' ? 1 : 0.42], colour: frame })
  face.box({ builder, min: [u - half - 0.28, spring + 0.45, 0], max: [u + half + 0.28, spring + 0.6, kind === 'columns' ? 1.15 : 0.55], colour: frame })
  if (kind === 'columns') addPediment({ job, u, half: half + 0.28, y: spring + 0.6, colour: frame })
}

/** Low triangular gable with a raised edge */
function addPediment({ job: { layers: { plaster }, face }, u, half, y, colour }: { job: FacadeJob; u: number; half: number; y: number; colour: Color }) {
  const [rise, out, edge] = [half * 0.48, 1.15, 0.16]
  const field = [face.point(u - half, y, out - 0.18), face.point(u + half, y, out - 0.18), face.point(u, y + rise, out - 0.18)]
  plaster.triangle(field[0], field[1], field[2], colour, [0, 0, half * 2, 0, half, rise])
  for (const side of [-1, 1]) {
    const spots = [[u + side * half, y], [u, y + rise], [u, y + rise + edge], [u + side * half, y + edge]]
    const turned = side < 0 ? spots : [spots[1], spots[0], spots[3], spots[2]]
    const front = turned.map(([a, b]) => face.point(a, b, out))
    const back = turned.map(([a, b]) => face.point(a, b, 0))
    plaster.quad(front[0], front[1], front[2], front[3], [0, 0, half, edge], colour)
    plaster.quad(front[3], front[2], back[2], back[3], [0, 0, half, out], colour)
    plaster.quad(back[0], back[1], front[1], front[0], [0, 0, half, out], colour)
  }
}

function addArchRing({ job: { layers: { plaster, metal }, face }, u, half, spring, colour }: { job: FacadeJob; u: number; half: number; spring: number; colour: Color }) {
  const steps = 10
  const spot = (k: number, radius: number, d: number) => face.point(u - Math.cos((k / steps) * Math.PI) * radius, spring + Math.sin((k / steps) * Math.PI) * radius, d)
  const inner = half - 0.4
  for (let k = 0; k < steps; k++) {
    const [a, b, c, d] = [spot(k, inner, 0.35), spot(k + 1, inner, 0.35), spot(k + 1, half, 0.35), spot(k, half, 0.35)]
    plaster.quad(a, b, c, d, [0, 0, 0.6, 0.4], colour)
    plaster.quad(d, c, spot(k + 1, half, 0), spot(k, half, 0), [0, 0, 0.6, 0.35], colour)
    plaster.quad(spot(k, inner, 0), spot(k + 1, inner, 0), b, a, [0, 0, 0.6, 0.35], colour)
    metal.triangle(face.point(u, spring, 0.05), spot(k + 1, inner, 0.05), spot(k, inner, 0.05), dark, [0, 0, 1, 0, 1, 1])
  }
}
