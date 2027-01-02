import { Color } from 'three/webgpu'
import type { FacadeJob, FacadePlan, Finish } from './facade-job'
import { findPassage } from './find-passage'

const capital = new Color('#d8bd90')

interface Marked { job: FacadeJob; plan: FacadePlan; finish: Finish }

/** Pilasters, coloured strips and panel joints between the bays */
export function addWallMarks(marked: Marked) {
  addPiers(marked)
  addSeams(marked)
  addFieldBands(marked)
  addStripes(marked)
}

/** Giant pilasters and coloured strips on the boundaries between bays */
function addPiers({ job, plan, finish }: Marked) {
  const { layers, face, style, side, bottom, top, party, building } = job
  const pier = side ? undefined : building.look?.pier
  const strip = side?.strip ?? pier ?? finish.base
  for (const [i, mark] of plan.marks.entries()) {
    const u = i * plan.width
    const over = job.openings.find(({ u0, u1 }) => u > u0 - 0.4 && u < u1 + 0.4)?.top ?? 0
    const foot = Math.max(bottom, party, over + 0.3, plan.shopTop > bottom ? plan.shopTop : 0)
    if (mark === '|' && !over) {
      const [y0, y1] = [Math.max(bottom + (side?.pilasters?.[0] ?? 0) * style.floor, foot), bottom + (side?.pilasters?.[1] ?? plan.levels) * style.floor]
      face.box({ builder: layers.plaster, min: [u - 0.38, y0, 0], max: [u + 0.38, y1, 0.28], colour: side?.strip ? new Color(side.strip) : finish.wall })
      face.box({ builder: layers.plaster, min: [u - 0.48, y0, 0], max: [u + 0.48, y0 + 0.5, 0.36], colour: job.accent })
      for (const [low, wide] of [[1.4, 0.44], [1.05, 0.5], [0.7, 0.58]]) face.box({ builder: layers.plaster, min: [u - wide, y1 - low, 0], max: [u + wide, y1 - low + 0.25, 0.28 + (wide - 0.38)], colour: capital })
      continue
    }
    if (mark !== '!' && !pier) continue
    if (side?.isStripFlush) {
      face.panel({ builder: layers[finish.skin], rect: [Math.max(u - 0.3, 0), Math.min(u + 0.3, face.length), foot, top], d: 0.012, uv: [0, foot, 0.6, top], colour: new Color(strip) })
      continue
    }
    face.box({ builder: layers.plaster, min: [Math.max(u - 0.22, 0), foot, 0], max: [Math.min(u + 0.22, face.length), top - 0.1, 0.22], colour: new Color(strip) })
  }
}

/** Wide band along the foot and the free sides of a field of other tiles */
function addFieldBands({ job: { layers, face, style, side, bottom, top, party }, finish }: Marked) {
  if (party > bottom) return
  const builder = layers[finish.skin]
  for (const { at, level, band } of side?.fields ?? []) {
    const [from, to] = at.map((share) => share * face.length)
    const low = bottom + level * style.floor - 0.3
    const colour = new Color(band)
    face.panel({ builder, rect: [from, to, low, low + 0.6], d: 0.014, uv: [from, 0, to, 0.6], colour })
    for (const [edge, side] of [[from, 1], [to, -1]]) {
      if (edge < 0.1 || edge > face.length - 0.1) continue
      const [a, b] = [edge, edge + side * 0.6].sort((p, q) => p - q)
      face.panel({ builder, rect: [a, b, low + 0.6, top], d: 0.014, uv: [0, 0, 0.6, top - low], colour })
    }
  }
}

/** Strips of paint that frame the bays of a blank wall */
function addStripes({ job: { layers, face, style, side, bottom, top, party }, plan, finish }: Marked) {
  if (!side?.stripes || party > bottom) return
  const { colour: paint, width, upright, level: { at: [from, to], floors } } = side.stripes
  const builder = layers[finish.skin]
  const colour = new Color(paint)
  const foot = Math.max(bottom, plan.shopTop)
  for (const [a, b] of upright) face.panel({ builder, rect: [a * face.length, b * face.length, foot, top], d: 0.024, uv: [0, foot, (b - a) * face.length, top], colour })
  for (const floor of floors) {
    const y = bottom + floor * style.floor - width / 2
    if (y > foot && y + width < top) face.panel({ builder, rect: [from * face.length, to * face.length, y, y + width], d: 0.021, uv: [from * face.length, 0, to * face.length, width], colour })
  }
}

/** Light joints of panel blocks */
function addSeams({ job, plan }: Marked) {
  const { layers: { plaster: builder }, building: { look }, side, style, face, bottom, top, party } = job
  const joint = side?.seam ?? look?.seam
  if (!joint || party > bottom) return
  const colour = new Color(joint)
  for (let i = 0; i <= plan.columns.length; i++) {
    const u = i * plan.width
    const foot = findPassage({ job, u: u - 0.3, width: 0.6 })?.top ?? Math.max(bottom, plan.shopTop)
    face.panel({ builder, rect: [Math.max(u - 0.06, 0), Math.min(u + 0.06, face.length), foot, top], d: 0.015, uv: [0, 0, 0.12, 20], colour })
  }
  for (let level = 1; level <= plan.levels; level++) {
    const y = bottom + level * style.floor
    if (y > plan.shopTop) face.panel({ builder, rect: [0, face.length, y - 0.06, y + 0.06], d: 0.018, uv: [0, 0, face.length, 0.12], colour })
  }
}
