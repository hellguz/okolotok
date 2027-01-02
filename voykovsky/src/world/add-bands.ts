import { Color, Vector3 } from 'three/webgpu'
import { Face } from '../geometry/face'
import type { MeshBuilder } from '../geometry/mesh-builder'
import { addBracket } from './add-bracket'
import type { Building, BuildingDesign, Point2, Ring } from './area'
import type { Layers } from './facade-job'
import { facadeStyles } from './facade-styles'

const steel = new Color('#5f6366')

/** Stretch of a wall where nothing may be fixed: edge, metres along it and the world height it reaches */
export interface BandGap { edge: number; from: number; to: number; top: number }

interface BandJob { layers: Layers; building: Building; ring: Ring; gaps: BandGap[]; bottom: number; top: number; wall: Color; accent: Color }
interface Band { y: number; height: number; depth: number; colour: Color }

/** Cornice, string courses, dentils, quoins, parapet and roof rail around a building */
export function addBands(job: BandJob) {
  const { building, bottom, top, wall, accent } = job
  const { design, style, levels, hipped } = building
  const { cornice } = facadeStyles[style]
  const floor = design.proportions?.floor ?? facadeStyles[style].floor
  const isBig = levels > 2
  const seen = design.cornice
  const hasDesign = !!(seen || design.belts)
  const edgeColour = seen?.colour ? new Color(seen.colour) : isBig ? accent : building.look ? new Color(building.trim) : wall
  addBand({ job, band: { y: top - 0.1, height: seen?.height ?? (isBig ? 0.45 : 0.25), depth: seen?.depth ?? cornice, colour: edgeColour } })
  if (seen?.brackets) addTeeth({ job, y: top - 0.1, pitch: seen.spacing ?? 1.1, size: [0.22, 0.45, seen.depth * 0.7], colour: edgeColour })
  if (seen?.heavy) addHeavyCornice({ job, y: top - 0.1, depth: seen.depth, colour: edgeColour })
  for (const { level, height, depth, dentils, colour: seenColour, skip = [] } of design.belts ?? []) {
    const y = bottom + level * floor - height / 2
    const colour = seenColour ? new Color(seenColour) : accent
    const beltJob = { ...job, gaps: [...job.gaps, ...skip.map((edge) => ({ edge, from: -1, to: 1000, top: Infinity }))] }
    addBand({ job: beltJob, band: { y, height, depth, colour } })
    if (dentils) addTeeth({ job: beltJob, y, pitch: 0.6, size: [0.24, 0.26, depth * 0.75], colour })
  }
  if (style === 'stalinist' && !hasDesign) {
    addBand({ job, band: { y: top - 0.75, height: 0.65, depth: 0.3, colour: accent } })
    addBand({ job, band: { y: bottom + floor * 2 - 0.15, height: 0.35, depth: 0.22, colour: accent } })
    if (levels > 6) addBand({ job, band: { y: top - floor - 0.6, height: 0.25, depth: 0.18, colour: accent } })
    addTeeth({ job, y: top - 0.1, pitch: 0.55, size: [0.2, 0.26, 0.62], colour: accent })
    addQuoins(job)
  }
  const foot = top - 0.1 + (seen?.height ?? 0.45)
  if (design.rail) addRail({ job, foot, isStone: design.rail === 'stone', shape: design.railShape })
  if (!hipped && design.rail !== 'stone' && !seen?.isEaves) addBand({ job, band: { y: top + 0.1, height: isBig ? 0.8 : 0.4, depth: 0.06, colour: wall } })
}

/** Frieze with two mouldings and consoles close together under a projecting slab */
function addHeavyCornice({ job, y, depth, colour }: { job: BandJob; y: number; depth: number; colour: Color }) {
  const { layers: { plaster: builder }, ring, wall } = job
  const frieze = wall.clone().lerp(colour, 0.35)
  for (const [low, height, out, paint] of [[-0.12, 0.12, depth * 0.8, colour], [-0.62, 0.5, 0.16, frieze], [-0.78, 0.16, 0.3, colour], [-1.5, 0.12, 0.12, colour]] satisfies [number, number, number, Color][]) addBand({ job, band: { y: y + low, height, depth: out, colour: paint } })
  for (const [, face] of freeFaces({ ring, y })) {
    const count = Math.max(Math.round(face.length / 0.85), 1)
    for (let i = 0; i < count; i++) addBracket({ builder, face, u: ((i + 0.5) * face.length) / count, y: y - 0.12, size: [0.26, 0.48, depth * 0.72], colour: frieze })
  }
}

/** Profile running around the outline with mitred corners, left out where another part or a way through stands */
function addBand({ job: { layers: { plaster: builder }, ring: { points, party }, gaps }, band: { y, height, depth, colour } }: { job: BandJob; band: Band }) {
  for (let i = 0; i < points.length; i++) {
    if (party[i] > y + height * 0.5) continue
    const j = (i + 1) % points.length
    const length = Math.hypot(points[j][0] - points[i][0], points[j][1] - points[i][1])
    const cuts = gaps.filter(({ edge, top }) => edge === i && top > y).sort((a, b) => a.from - b.from)
    let start = 0
    for (const { from, to } of [...cuts, { from: length, to: length }]) {
      if (from - start > 0.05) {
        const share = [start / length, from / length]
        const inner = share.map((t) => between(points[i], points[j], t))
        const normal = outward(points[i], points[j])
        const outer = inner.map(([x, z], end): Point2 => share[end] === 0 ? mitre(points, i, depth) : share[end] === 1 ? mitre(points, j, depth) : [x + normal[0] * depth, z + normal[1] * depth])
        addProfile({ builder, inner, outer, y0: y, y1: y + height, colour })
      }
      start = Math.max(start, to)
    }
  }
}

function addProfile({ builder, inner: [b, a], outer: [bo, ao], y0, y1, colour }: { builder: MeshBuilder; inner: Point2[]; outer: Point2[]; y0: number; y1: number; colour: Color }) {
  const length = Math.hypot(a[0] - b[0], a[1] - b[1])
  const depth = Math.hypot(bo[0] - b[0], bo[1] - b[1])
  const far = [at(ao, y0), at(bo, y0), at(bo, y1), at(ao, y1)]
  const near = [at(a, y0), at(b, y0), at(b, y1), at(a, y1)]
  builder.quad(far[0], far[1], far[2], far[3], [0, y0, length, y1], colour)
  builder.quad(near[0], near[1], far[1], far[0], [0, 0, length, depth], colour)
  builder.quad(far[3], far[2], near[2], near[3], [0, 0, length, depth], colour)
  builder.quad(near[0], far[0], far[3], near[3], [0, 0, depth, y1 - y0], colour)
  builder.quad(far[1], near[1], near[2], far[2], [0, 0, depth, y1 - y0], colour)
}

function at([x, z]: Point2, y: number) {
  return new Vector3(x, y, z)
}

function between(a: Point2, b: Point2, t: number): Point2 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
}

/** Row of blocks hanging under a band: dentils or brackets */
function addTeeth({ job: { layers: { plaster: builder }, ring, gaps }, y, pitch, size: [width, height, depth], colour }: { job: BandJob; y: number; pitch: number; size: number[]; colour: Color }) {
  for (const [edge, face] of freeFaces({ ring, y })) {
    const count = Math.max(Math.floor(face.length / pitch), 1)
    for (let i = 0; i < count; i++) {
      const u = ((i + 0.5) * face.length) / count
      if (gaps.some((gap) => gap.edge === edge && gap.top > y && face.length - u > gap.from - width && face.length - u < gap.to + width)) continue
      face.box({ builder, min: [u - width / 2, y - height, 0], max: [u + width / 2, y, depth], colour })
    }
  }
}

function freeFaces({ ring: { points, party }, y }: { ring: Ring; y: number }) {
  return points.flatMap((a, edge): [number, Face][] => {
    const b = points[(edge + 1) % points.length]
    return party[edge] > y ? [] : [[edge, new Face({ from: at(b, 0), to: at(a, 0) })]]
  })
}

function addQuoins({ layers: { grooved: builder }, building, ring, bottom, top, accent: colour }: BandJob) {
  const low = bottom + facadeStyles[building.style].floor * 2
  for (const [, face] of freeFaces({ ring, y: low })) {
    if (face.length <= 9) continue
    for (const [from, to] of [[-0.07, 0.8], [face.length - 0.8, face.length + 0.07]]) face.box({ builder, min: [from, low, 0], max: [to, top - 0.7, 0.07], colour })
  }
}

/** Steel rail, or a stone balustrade with pedestals, along the roof edge */
function addRail({ job: { layers, ring, accent, wall, gaps }, foot, isStone, shape: { solidBelow = 0, skip = [] } = {} }: { job: BandJob; foot: number; isStone: boolean; shape?: BuildingDesign['railShape'] }) {
  const [builder, colour] = isStone ? [layers.plaster, accent] : [layers.metal, steel]
  for (const [edge, face] of freeFaces({ ring, y: foot })) {
    if (face.length < 0.6 || skip.includes(edge) || gaps.some((gap) => gap.edge === edge && gap.top > foot)) continue
    const d = isStone ? 0.1 : -0.1
    if (face.length < solidBelow) {
      face.box({ builder, min: [-0.05, foot, -0.25], max: [face.length + 0.05, foot + 0.85, 0.05], colour: wall, hasBack: true })
      face.box({ builder, min: [-d, foot + 0.85, -0.33], max: [face.length + d, foot + 1.05, d], colour, hasBack: true })
      continue
    }
    const bars = isStone ? [[0, 0.15, 0.3], [0.85, 1.05, 0.34]] : [[0.45, 0.49, 0.04], [0.9, 0.95, 0.05]]
    for (const [low, high, thick] of bars) face.box({ builder, min: [-d, foot + low, d - thick], max: [face.length + d, foot + high, d], colour, hasBack: true })
    const spans = Math.max(Math.round(face.length / (isStone ? 3 : 2)), 1)
    const half = isStone ? 0.22 : 0.02
    for (let i = 0; i <= spans; i++) {
      const u = (i * face.length) / spans
      face.box({ builder, min: [u - half, foot, d - half * 2], max: [u + half, foot + (isStone ? 1.2 : 0.95), d + (isStone ? 0.04 : 0)], colour, hasBack: true })
      if (!isStone || i === spans) continue
      for (let k = 1; k < 7; k++) {
        const middle = u + (k * face.length) / spans / 7
        face.box({ builder, min: [middle - 0.08, foot + 0.15, d - 0.24], max: [middle + 0.08, foot + 0.85, d - 0.08], colour, hasBack: true })
      }
    }
  }
}

function mitre(points: Point2[], i: number, depth: number): Point2 {
  const [before, spot, after] = [points[(i - 1 + points.length) % points.length], points[i], points[(i + 1) % points.length]]
  const n1 = outward(before, spot)
  const n2 = outward(spot, after)
  const scale = depth / Math.max(1 + n1[0] * n2[0] + n1[1] * n2[1], 0.5)
  return [spot[0] + (n1[0] + n2[0]) * scale, spot[1] + (n1[1] + n2[1]) * scale]
}

function outward(a: Point2, b: Point2): Point2 {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  return [(b[1] - a[1]) / length, -(b[0] - a[0]) / length]
}
