import { Color, Vector3 } from 'three/webgpu'
import { Face } from '../../geometry/face'
import type { Building, Point2, Ring } from '../area'
import type { Layers } from '../facade-job'
import { addRingProfile } from './add-ring-profile'
import type { RoofFeature, RoofGable, TownDesign } from './town-design'
import type { TownColours } from './town-job'

interface BandJob { layers: Layers; building: Building; town: TownDesign; ring: Ring; ringIndex: number; floors: number[]; top: number; colours: TownColours }

const zinc = new Color('#85898b')
const tooth = { pitch: 0.3, width: 0.14, height: 0.12 }

/** String courses, the cornice with the boards under the eaves, or the rim of a flat roof */
export function addTownBands(job: BandJob) {
  const { layers: { plaster: builder, metal }, town, ring: { points, party }, ringIndex, floors, top, colours: { trim, wall } } = job
  const plans = town.walls[ringIndex]
  for (const level of town.belts) {
    const y = floors[level]
    addRingProfile({ builder, points, isOn: plans.map(({ kind }) => kind === 'street' || kind === 'yard'), profile: [[0, y - 0.13], [0.04, y - 0.12], [0.05, y - 0.05], [0.1, y], [0.1, y + 0.05], [0, y + 0.08]], colour: trim })
  }
  const { cornice, roof } = town
  if (roof.isFlat) {
    const isOpen = party.map((height) => height < top)
    addRingProfile({ builder, points, isOn: isOpen, profile: [[0, top - 0.02], [0, top + 0.36]], colour: wall })
    addRingProfile({ builder: metal, points, isOn: isOpen, profile: [[0, top + 0.33], [0.05, top + 0.33], [0.05, top + 0.4], [-0.3, top + 0.41], [-0.3, top - 0.05]], colour: zinc })
    return
  }
  const isCarried = points.map((_, i) => party[i] < top - 0.3 && !(ringIndex === 0 && isUnderGable({ points, i, gables: roof.gables })))
  const { line, isOn } = openUnderGables({ points, isOn: isCarried, features: ringIndex === 0 ? roof.features.filter(({ cutsEaves }) => cutsEaves) : [] })
  const eaves = roof.lines.find(({ kind }) => kind === 'eaves')
  const reach = eaves?.slope ? -roof.start / eaves.slope : 0.3
  const foot = top + roof.start
  const { depth } = cornice
  const height = Math.max(Math.min(cornice.height, foot - findHeads(job) - 0.05), 0.08)
  const steps = [[0, foot - height], [depth * 0.22, foot - height], [depth * 0.28, foot - height * 0.62], [depth * 0.55, foot - height * 0.55], [depth * 0.62, foot - height * 0.4], [depth * 0.85, foot - height * 0.32], [depth, foot - 0.05]]
  // a deep cornice carries the gutter, a flat one ends under boards
  addRingProfile({ builder, points: line, isOn, profile: depth > reach ? [...steps, [depth, foot]] : [...steps, [reach, foot - 0.05], [reach, foot]], colour: trim })
  if (depth > reach) addRingProfile({ builder: metal, points: line, isOn, profile: [[depth + 0.01, foot - 0.01], [depth + 0.01, foot + 0.01], [reach - 0.1, foot + 0.05]], colour: zinc })
  if (cornice.hasDentils && height > 0.25) points.forEach((a, i) => {
    if (isCarried[i] && plans[i].kind === 'street') addTeeth({ job, a, b: points[(i + 1) % points.length], y: foot - height * 0.56, depth: depth * 0.5 })
  })
}

/** Outline with gaps in the cornice where the wall of a cross gable goes up through it */
function openUnderGables({ points, isOn, features }: { points: Point2[]; isOn: boolean[]; features: RoofFeature[] }) {
  const line: Point2[] = []
  const on: boolean[] = []
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const [dx, dz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    line.push(a)
    on.push(isOn[i])
    for (const { at: [x, , z], out, size: [width] } of features) {
      const middle = (x - a[0]) * dx + (z - a[1]) * dz
      const [from, to] = [Math.max(middle - width / 2, 0), Math.min(middle + width / 2, length)]
      if (dz * out[0] - dx * out[1] < 0.9 || Math.abs((x - a[0]) * dz - (z - a[1]) * dx) > 0.5 || to - from < 0.3) continue
      line.push([a[0] + dx * from, a[1] + dz * from], [a[0] + dx * to, a[1] + dz * to])
      on.push(false, isOn[i])
    }
  })
  return { line, isOn: on }
}

/** World height of the highest window heads */
function findHeads({ town: { window: [, height, sill], floors: levels }, floors }: BandJob) {
  const last = levels.length - 1
  const share = last > 1 && levels[last] < levels[last - 1] ? 0.85 : 1
  return Math.min(floors[last] + sill + height * share, floors[last + 1] - 0.22) + 0.06
}

function isUnderGable({ points, i, gables }: { points: Point2[]; i: number; gables: RoofGable[] }) {
  const next = points[(i + 1) % points.length]
  return gables.some(({ line }) => distance(line, points[i]) < 0.4 && distance(line, next) < 0.4)
}

function distance([ax, az, bx, bz]: number[], [x, z]: Point2) {
  const [dx, dz] = [bx - ax, bz - az]
  const share = Math.min(Math.max(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0), 1)
  return Math.hypot(x - ax - dx * share, z - az - dz * share)
}

function addTeeth({ job: { layers: { plaster: builder }, colours: { trim } }, a, b, y, depth }: { job: BandJob; a: Point2; b: Point2; y: number; depth: number }) {
  const face = new Face({ from: new Vector3(b[0], 0, b[1]), to: new Vector3(a[0], 0, a[1]) })
  const count = Math.floor(face.length / tooth.pitch)
  const pitch = face.length / Math.max(count, 1)
  builder.isSmall = true
  for (let i = 0; i < count; i++) face.box({ builder, min: [(i + 0.5) * pitch - tooth.width / 2, y - tooth.height, 0], max: [(i + 0.5) * pitch + tooth.width / 2, y, depth], colour: trim })
  builder.isSmall = false
}
