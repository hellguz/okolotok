import { Color, Vector3 } from 'three/webgpu'
import { Face } from '../../geometry/face'
import { addWindowUnit } from '../add-window-unit'
import { scatter } from '../scatter'
import { addMoulding } from './add-moulding'
import type { RoofJob } from './add-town-roof'
import type { RoofFeature } from './town-design'

const zinc = new Color('#878c8e')
/** How far the roof of a dormer stands out at its sides and in front */
const [over, ahead] = [0.12, 0.16]
const shedSlope = 0.36
const arcSteps = 8
const eyebrowSteps = 14

/** Small house on the roof with a window: under a gable, an arch, a flatter slope or a swell of the tiles */
export function addDormer({ job, feature }: { job: RoofJob; feature: RoofFeature }) {
  const { top, layers, colours: { trim, roof }, skin } = job
  const { kind, at: [x, y, z], out: [ox, oz], slope, size: [width, height] } = feature
  const foot = new Vector3(x, 0, z)
  const right = new Vector3(oz, 0, -ox)
  const face = new Face({ from: foot.clone().addScaledVector(right, -width / 2), to: foot.clone().addScaledVector(right, width / 2) })
  const base = top + y
  const crown = findCrown(feature)
  if (kind !== 'eyebrow') {
    addCheeks({ job, face, base, feature })
    addFront({ job, feature, face, base })
    for (let i = 1; i < crown.length; i++) layers.plaster.triangle(face.point(width / 2, base + height * 0.98, 0), face.point(crown[i][0], base + crown[i][1], 0), face.point(crown[i - 1][0], base + crown[i - 1][1], 0), trim)
  }
  if (kind === 'shed') return addShedRoof({ job, face, base, feature })
  const surface = kind === 'segment' ? layers.metal : layers[skin]
  const colour = kind === 'segment' ? zinc : roof
  const front = kind === 'eyebrow' ? 0.05 : ahead
  let run = 0
  for (let i = 1; i < crown.length; i++) {
    const [[u0, h0], [u1, h1]] = [crown[i - 1], crown[i]]
    const next = run + Math.hypot(u1 - u0, h1 - h0)
    const [far0, far1] = [-h0 / slope, -h1 / slope]
    surface.quad(face.point(u0, base + h0, front), face.point(u1, base + h1, front), face.point(u1, base + h1, far1), face.point(u0, base + h0, far0), [run, 0, next, Math.max(h0, h1) / slope + front], colour)
    // underside in front of the wall
    if (kind !== 'eyebrow') layers.plaster.quad(face.point(u1, base + h1 - 0.03, front), face.point(u0, base + h0 - 0.03, front), face.point(u0, base + h0 - 0.03, 0), face.point(u1, base + h1 - 0.03, 0), [run, 0, next, front], trim)
    run = next
  }
  if (kind === 'eyebrow') return addEyebrowFront({ job, face, base, feature, crown })
  addMoulding({ builder: layers.plaster, face, path: crown.map(([u, h]) => [u, base + h - 0.1]), width: 0.095, depth: ahead, from: 0.02, colour: trim })
}

/** Line of the roof over the front, from left to right: [u, height above the foot] */
function findCrown({ kind, size: [width, height] }: RoofFeature): number[][] {
  if (kind === 'gable') {
    const rise = 0.84
    return [[-over, height - over * rise], [width / 2, height + (width / 2) * rise], [width + over, height - over * rise]]
  }
  if (kind === 'segment') return Array.from({ length: arcSteps + 1 }, (_, i) => {
    const across = (i / arcSteps) * 2 - 1
    return [width / 2 + across * (width / 2 + over), height + (1 - across * across) * width * 0.2]
  })
  if (kind === 'eyebrow') return Array.from({ length: eyebrowSteps + 1 }, (_, i) => [(i / eyebrowSteps) * width, height * (0.5 - 0.5 * Math.cos((i / eyebrowSteps) * Math.PI * 2))])
  return []
}

/** Triangles of wall between the front and the slope */
function addCheeks({ job: { layers, skin, colours: { roof } }, face, base, feature: { kind, slope, size: [width, height] } }: { job: RoofJob; face: Face; base: number; feature: RoofFeature }) {
  const rise = kind === 'shed' ? findShedRise(slope) : 0
  const back = height / (slope - rise)
  const colour = roof.clone().multiplyScalar(0.92)
  const high = base + height + rise * back
  const uv = [0, 0, 0, height, back, height + rise * back]
  layers[skin].triangle(face.point(0, base, 0), face.point(0, base + height, 0), face.point(0, high, -back), colour, uv)
  layers[skin].triangle(face.point(width, base, 0), face.point(width, high, -back), face.point(width, base + height, 0), colour, [0, 0, back, height + rise * back, 0, height])
}

/** Board front with one or more windows side by side */
function addFront({ job: { layers, colours: { trim, frame }, building: { id } }, face, base, feature: { at, size: [width, height] } }: { job: RoofJob; face: Face; base: number; feature: RoofFeature }) {
  const count = Math.max(Math.round(width / 0.95), 1)
  const [low, high] = [base + 0.13, base + height - 0.1]
  const bay = (width - 0.1) / count
  face.panel({ builder: layers.plaster, rect: [0, width, base - 0.15, low], uv: [0, 0, width, 0.28], colour: trim })
  face.panel({ builder: layers.plaster, rect: [0, width, high, base + height], uv: [0, 0, width, 0.1], colour: trim })
  for (let i = 0; i <= count; i++) {
    const u = 0.05 + i * bay
    face.box({ builder: layers.plaster, min: [Math.max(u - 0.07, 0), low, -0.06], max: [Math.min(u + 0.07, width), high, 0], colour: trim })
  }
  for (let i = 0; i < count; i++) addWindowUnit({ layers, face, rect: [0.12 + i * bay, 0.05 + (i + 1) * bay - 0.07, low, high], d: -0.07, age: 'wood', room: 'home', seed: scatter(id % 9973, 400 + i + Math.round(at[0] + at[2]) * 3), colour: frame, cells: [[0, 0.5, 0, 1], [0.5, 1, 0, 1]] })
  face.box({ builder: layers.metal, min: [-0.04, low - 0.03, 0], max: [width + 0.04, low, 0.07], colour: zinc })
}

/** On flat roofs the dormer has no slope of its own */
function findShedRise(slope: number) {
  return slope > 0.7 ? shedSlope : 0
}

function addShedRoof({ job: { layers, skin, colours: { roof, trim } }, face, base, feature: { slope, size: [width, height] } }: { job: RoofJob; face: Face; base: number; feature: RoofFeature }) {
  const rise = findShedRise(slope)
  const back = height / (slope - rise)
  const [low, high] = [base + height + 0.04 - ahead * rise, base + height + 0.04 + back * rise]
  const [a, b] = [-over, width + over]
  layers[rise ? skin : 'metal'].quad(face.point(a, low, ahead), face.point(b, low, ahead), face.point(b, high, -back), face.point(a, high, -back), [a, 0, b, back + ahead], rise ? roof : zinc)
  const thick = 0.12
  layers.plaster.quad(face.point(a, low - thick, ahead), face.point(b, low - thick, ahead), face.point(b, low, ahead), face.point(a, low, ahead), [a, 0, b, thick], trim)
  layers.plaster.quad(face.point(a, low - thick, -0.02), face.point(b, low - thick, -0.02), face.point(b, low - thick, ahead), face.point(a, low - thick, ahead), [a, 0, b, ahead], trim)
  layers.plaster.quad(face.point(a, high - thick, -back), face.point(a, low - thick, ahead), face.point(a, low, ahead), face.point(a, high, -back), [0, 0, back, thick], trim)
  layers.plaster.quad(face.point(b, low - thick, ahead), face.point(b, high - thick, -back), face.point(b, high, -back), face.point(b, low, ahead), [0, 0, back, thick], trim)
}

/** Low window in a dark board under the swell */
function addEyebrowFront({ job: { layers, colours: { roof, frame }, building: { id } }, face, base, feature: { size: [width, height] }, crown }: { job: RoofJob; face: Face; base: number; feature: RoofFeature; crown: number[][] }) {
  const board = roof.clone().multiplyScalar(0.45)
  for (let i = 1; i < crown.length; i++) {
    const [[u0, h0], [u1, h1]] = [crown[i - 1], crown[i]]
    layers.plaster.quad(face.point(u0, base - 0.12, 0), face.point(u1, base - 0.12, 0), face.point(u1, base + h1, 0), face.point(u0, base + h0, 0), [u0, 0, u1, h0 + 0.12], board)
  }
  addWindowUnit({ layers, face, rect: [width * 0.31, width * 0.69, base + 0.02, base + height * 0.66], d: 0.01, age: 'wood', room: 'home', seed: scatter(id % 9973, 500), colour: frame, cells: [[0, 0.5, 0, 1], [0.5, 1, 0, 1]] })
}
