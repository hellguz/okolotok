import { Color } from 'three/webgpu'
import type { Fitting } from './area'
import type { FacadeJob } from './facade-job'
import { groundAt } from './ground-at'

const frame = new Color('#4b4e50')
const seam = new Color('#2b2d2f')
const step = new Color('#a9a69e')

interface Part { job: FacadeJob; fitting: Fitting; low: number; high: number }

/** Metal doors, gates, louvres and painted strips of service buildings */
export function addFittings(job: FacadeJob) {
  for (const fitting of job.side?.fittings ?? []) {
    const ground = groundAt(job, fitting.at)
    const part: Part = { job, fitting, low: ground + fitting.from, high: Math.min(ground + fitting.to, job.top - 0.05) }
    if (fitting.kind === 'strip') addStrip(part)
    else if (fitting.kind === 'louvre') addLouvre(part)
    else addLeaves(part)
  }
}

function addStrip({ job: { face, layers: { plaster: builder } }, fitting: { at, width, depth, colours }, low, high }: Part) {
  face.box({ builder, min: [at - width / 2, low, 0], max: [at + width / 2, high, depth ?? 0.05], colour: new Color(colours[0]) })
}

function addLouvre({ job: { face, layers: { metal: builder } }, fitting: { at, width, colours: [slat, dark] }, low, high }: Part) {
  const [from, to] = [at - width / 2, at + width / 2]
  const colour = new Color(slat)
  face.box({ builder, min: [from, low, 0], max: [to, high, 0.03], colour: new Color(dark) })
  for (let y = low + 0.04; y < high - 0.08; y += 0.15) face.box({ builder, min: [from + 0.03, y, 0.03], max: [to - 0.03, y + 0.07, 0.07], colour })
}

/** One leaf, or two from a width of 1.2 m on; a door also has a step */
function addLeaves({ job: { face, layers: { metal, plaster } }, fitting: { kind, at, width, colours }, low, high }: Part) {
  const [from, to] = [at - width / 2, at + width / 2]
  const colour = new Color(colours[0])
  face.box({ builder: metal, min: [from - 0.08, low, 0], max: [to + 0.08, high + 0.08, 0.05], colour: frame })
  const count = width < 1.2 ? 1 : 2
  const leaf = width / count
  for (let i = 0; i < count; i++) {
    const left = from + i * leaf
    face.box({ builder: metal, min: [left + 0.015, low + 0.1, 0.05], max: [left + leaf - 0.015, high, 0.09], colour })
    const handle = i === 0 && count === 2 ? left + leaf - 0.14 : left + 0.08
    face.box({ builder: metal, min: [handle, low + 1.02, 0.09], max: [handle + 0.06, low + 1.2, 0.12], colour: seam })
  }
  if (kind === 'door') face.box({ builder: plaster, min: [from - 0.2, low - 0.5, 0], max: [to + 0.2, low + 0.1, 0.55], colour: step })
}
