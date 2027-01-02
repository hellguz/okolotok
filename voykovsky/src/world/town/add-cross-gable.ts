import { Color, Vector3 } from 'three/webgpu'
import { Face } from '../../geometry/face'
import { addWindowUnit } from '../add-window-unit'
import { scatter } from '../scatter'
import { addMoulding } from './add-moulding'
import type { RoofJob } from './add-town-roof'
import { findLayer } from './find-layer'
import type { RoofFeature } from './town-design'
import { traceHole } from './trace-hole'

const zinc = new Color('#85898b')
/** How far the roof stands out at the sides and in front, and how deep the windows lie */
const [over, ahead, recess] = [0.18, 0.28, 0.12]
/** Height of the raking cornice and of the ledge under the triangle */
const [rake, ledge] = [0.24, 0.16]
const circleSteps = 24
const archSteps = 12

/** Gable over the middle of a front, flush with its wall: an attic storey with windows, or only the triangle of a pediment with a round or half-round window */
export function addCrossGable({ job, feature }: { job: RoofJob; feature: RoofFeature }) {
  const { layers, top, town, skin, colours: { trim, roof } } = job
  const { at: [x, y, z], out: [ox, oz], slope, size: [width, height], rise = width * 0.24, isCurved = false } = feature
  const foot = new Vector3(x + ox * 0.02, 0, z + oz * 0.02)
  const right = new Vector3(oz, 0, -ox)
  const face = new Face({ from: foot.clone().addScaledVector(right, -width / 2), to: foot.clone().addScaledVector(right, width / 2) })
  const base = top + y
  const eaves = base + height
  const pitch = rise / (width / 2)
  const crown = isCurved ? arch({ width, height, rise }) : [[-over, height - over * pitch], [width / 2, height + rise], [width + over, height - over * pitch]]
  const steps = crown.slice(1).map(([u, h], i) => Math.hypot(u - crown[i][0], h - crown[i][1]))
  addTriangle({ job, face, feature, eaves, rise })
  if (height) {
    addStorey({ job, face, feature, base, eaves })
    addCheeks({ job, face, base, height, slope, width })
    addMoulding({ builder: layers.plaster, face, path: [[0, eaves - ledge / 2], [width, eaves - ledge / 2]], width: ledge, depth: 0.12, colour: trim })
  }
  for (let i = 1; i < crown.length; i++) {
    const [[u0, h0], [u1, h1]] = [crown[i - 1], crown[i]]
    const [a, b] = i < crown.length / 2 ? [sum(steps.slice(0, i - 1)), sum(steps.slice(0, i))] : [sum(steps.slice(i - 1)), sum(steps.slice(i))]
    // tiles lie in rows from the eaves of the gable up to its ridge
    const uv = [[-ahead, a], [-ahead, b], [h1 / slope, b], [h0 / slope, a]]
    const [p, q, r, s] = [face.point(u0, base + h0, ahead), face.point(u1, base + h1, ahead), face.point(u1, base + h1, -h1 / slope), face.point(u0, base + h0, -h0 / slope)]
    layers[skin].triangle(p, q, r, roof, [uv[0], uv[1], uv[2]].flat())
    layers[skin].triangle(p, r, s, roof, [uv[0], uv[2], uv[3]].flat())
    layers.plaster.quad(face.point(u1, base + h1 - 0.04, ahead), face.point(u0, base + h0 - 0.04, ahead), face.point(u0, base + h0 - 0.04, 0), face.point(u1, base + h1 - 0.04, 0), [0, 0, a + b, ahead], trim)
  }
  addMoulding({ builder: layers.plaster, face, path: crown.map((spot) => sink({ spot, by: rake, middle: isCurved ? [width / 2, height] : undefined })).map(([u, h]) => [u, base + h]), width: rake * 0.55, depth: ahead * 0.5, colour: trim })
  addMoulding({ builder: layers.plaster, face, path: crown.map((spot) => sink({ spot, by: rake * 0.5, middle: isCurved ? [width / 2, height] : undefined })).map(([u, h]) => [u, base + h]), width: rake * 0.46, depth: ahead, colour: trim })
  if (!isCurved) addRidge({ job, face, base, feature, rise })
  if (town.surround !== 'none' && height && !feature.isBare) for (const u of [0, width - 0.22]) face.box({ builder: layers.plaster, min: [u, base, 0], max: [u + 0.22, eaves - ledge / 2, 0.05], colour: trim })
}

/** Zinc on the ridge */
function addRidge({ job: { layers }, face, base, feature: { slope, size: [width, height] }, rise }: { job: RoofJob; face: Face; base: number; feature: RoofFeature; rise: number }) {
  const pitch = rise / (width / 2)
  layers.metal.quad(face.point(width / 2 - 0.12, base + height + rise + 0.03 - 0.12 * pitch, ahead), face.point(width / 2, base + height + rise + 0.05, ahead), face.point(width / 2, base + height + rise + 0.05, -(height + rise) / slope), face.point(width / 2 - 0.12, base + height + rise + 0.03 - 0.12 * pitch, -(height + rise) / slope), [0, 0, 0.12, 2], zinc)
  layers.metal.quad(face.point(width / 2, base + height + rise + 0.05, ahead), face.point(width / 2 + 0.12, base + height + rise + 0.03 - 0.12 * pitch, ahead), face.point(width / 2 + 0.12, base + height + rise + 0.03 - 0.12 * pitch, -(height + rise) / slope), face.point(width / 2, base + height + rise + 0.05, -(height + rise) / slope), [0, 0, 0.12, 2], zinc)
}

/** Outline of a curved gable from its left foot to its right one */
function arch({ width, height, rise }: { width: number; height: number; rise: number }) {
  return Array.from({ length: archSteps + 1 }, (_, i) => {
    const angle = Math.PI * (1 - i / archSteps)
    return [width / 2 + (Math.cos(angle) * width) / 2, height + Math.sin(angle) * rise]
  })
}

/** Moves a spot of the outline down, or towards the middle of an arch */
function sink({ spot: [u, h], by, middle }: { spot: number[]; by: number; middle?: number[] }) {
  if (!middle) return [u, h - by]
  const length = Math.hypot(u - middle[0], h - middle[1])
  return [u - ((u - middle[0]) / length) * by, h - ((h - middle[1]) / length) * by]
}

function sum(values: number[]) {
  return values.reduce((a, b) => a + b, 0)
}

/** Wall between the slopes of the gable, around its window */
function addTriangle({ job, face, feature: { size: [width], opening = 'none', at, isCurved = false }, eaves, rise }: { job: RoofJob; face: Face; feature: RoofFeature; eaves: number; rise: number }) {
  const { layers, town, colours: { wall, trim, frame }, building: { id } } = job
  const builder = layers[findLayer({ layers, skin: town.skin })]
  const rim = isCurved ? arch({ width, height: eaves, rise }).reverse() : [[0, eaves], [width, eaves], [width / 2, eaves + rise]]
  if (opening === 'none') {
    for (let i = 2; i < rim.length; i++) builder.triangle(face.point(...spotOf(rim[0]), 0), face.point(...spotOf(rim[i - 1]), 0), face.point(...spotOf(rim[i]), 0), wall, [rim[0], rim[i - 1], rim[i]].flat())
    return
  }
  const isHalf = opening === 'half'
  const size = Math.min(rise * (isHalf ? 0.44 : 0.25), isHalf ? 1.1 : 0.6)
  const low = eaves + rise * (isHalf ? 0.2 : 0.38) - (isHalf ? 0 : size)
  const hole = isHalf
    ? Array.from({ length: circleSteps / 2 + 1 }, (_, i) => turn({ middle: [width / 2, low], size, angle: (i / circleSteps) * Math.PI * 2 }))
    : Array.from({ length: circleSteps }, (_, i) => turn({ middle: [width / 2, low + size], size, angle: (i / circleSteps) * Math.PI * 2 }))
  const middle = [width / 2, isHalf ? low + size * 0.4 : low + size]
  const angles = [...hole, ...rim].map(([u, y]) => Math.atan2(y - middle[1], u - middle[0])).sort((a, b) => a - b)
  angles.forEach((angle, i) => {
    const next = i + 1 < angles.length ? angles[i + 1] : angles[0] + Math.PI * 2
    if (next - angle < 0.0001) return
    const [a, b, c, d] = [cast({ outline: hole, middle, angle }), cast({ outline: rim, middle, angle }), cast({ outline: rim, middle, angle: next }), cast({ outline: hole, middle, angle: next })]
    builder.triangle(face.point(...spotOf(a), 0), face.point(...spotOf(b), 0), face.point(...spotOf(c), 0), wall, [a, b, c].flat())
    builder.triangle(face.point(...spotOf(a), 0), face.point(...spotOf(c), 0), face.point(...spotOf(d), 0), wall, [a, c, d].flat())
    layers.plaster.quad(face.point(...spotOf(a), -recess), face.point(...spotOf(a), 0), face.point(...spotOf(d), 0), face.point(...spotOf(d), -recess), [0, 0, recess, 0.2], trim)
  })
  // moulding clockwise, so that it grows outwards
  addMoulding({ builder: layers.plaster, face, path: [...(isHalf ? hole : [...hole, hole[0]])].reverse(), width: 0.13, depth: 0.05, colour: trim })
  if (isHalf) face.box({ builder: layers.plaster, min: [width / 2 - size - 0.16, low - 0.1, 0], max: [width / 2 + size + 0.16, low, 0.1], colour: trim })
  const cells = isHalf ? [[0, 0.33, 0, 1], [0.33, 0.67, 0, 1], [0.67, 1, 0, 1]] : [[0, 0.5, 0, 0.5], [0.5, 1, 0, 0.5], [0, 0.5, 0.5, 1], [0.5, 1, 0.5, 1]]
  addWindowUnit({ layers, face, rect: [width / 2 - size, width / 2 + size, low, low + size * (isHalf ? 1 : 2)], d: -recess + 0.02, age: 'wood', room: 'empty', seed: scatter(id % 9973, 610 + Math.round(at[0])), colour: frame, cells })
}

/** Attic storey with a row of windows */
function addStorey({ job, face, feature: { size: [width], windows = 1, at, isBare = false }, base, eaves }: { job: RoofJob; face: Face; feature: RoofFeature; base: number; eaves: number }) {
  const { layers, town, colours: { wall, trim, frame }, building: { id } } = job
  const builder = layers[findLayer({ layers, skin: town.skin })]
  const bay = width / windows
  const half = Math.min(town.window[0], bay - 0.5) / 2
  const [low, high] = [base + 0.62, Math.min(eaves - 0.32, base + 0.62 + town.window[1])]
  let start = 0
  for (let i = 0; i < windows; i++) {
    const middle = (i + 0.5) * bay
    const rect = [middle - half, middle + half, low, high]
    face.panel({ builder, rect: [start, rect[0], base, eaves], uv: [start, 0, rect[0], eaves - base], colour: wall })
    face.panel({ builder, rect: [rect[0], rect[1], base, low], uv: [rect[0], 0, rect[1], low - base], colour: wall })
    face.panel({ builder, rect: [rect[0], rect[1], high, eaves], uv: [rect[0], high - base, rect[1], eaves - base], colour: wall })
    start = rect[1]
    const corners = [[rect[0], low], [rect[1], low], [rect[1], high], [rect[0], high]]
    corners.forEach((a, k) => {
      const b = corners[(k + 1) % 4]
      layers.plaster.quad(face.point(...spotOf(a), -recess), face.point(...spotOf(a), 0), face.point(...spotOf(b), 0), face.point(...spotOf(b), -recess), [0, 0, recess, 1], wall)
    })
    addWindowUnit({ layers, face, rect, d: -recess + 0.02, age: 'wood', room: 'home', seed: scatter(id % 9973, 600 + i + Math.round(at[0])), colour: frame, cells: [[0, 0.5, 0, 0.66], [0.5, 1, 0, 0.66], [0, 0.5, 0.66, 1], [0.5, 1, 0.66, 1]] })
    if (town.surround !== 'none' && !isBare) addMoulding({ builder: layers.plaster, face, path: traceHole({ rect, rise: 0 }), width: 0.14, depth: 0.035, colour: trim })
    face.box({ builder: layers.plaster, min: [rect[0] - 0.08, low - 0.08, 0], max: [rect[1] + 0.08, low, 0.1], colour: trim })
  }
  face.panel({ builder, rect: [start, width, base, eaves], uv: [start, 0, width, eaves - base], colour: wall })
}

/** Sides of the attic storey back to the slope */
function addCheeks({ job: { layers, town, colours: { wall } }, face, base, height, slope, width }: { job: RoofJob; face: Face; base: number; height: number; slope: number; width: number }) {
  const builder = layers[findLayer({ layers, skin: town.skin })]
  const back = height / slope
  builder.triangle(face.point(0, base, 0), face.point(0, base + height, 0), face.point(0, base + height, -back), wall, [0, 0, 0, height, back, height])
  builder.triangle(face.point(width, base, 0), face.point(width, base + height, -back), face.point(width, base + height, 0), wall, [0, 0, back, height, 0, height])
}

function spotOf([u, y]: number[]): [number, number] {
  return [u, y]
}

function turn({ middle: [u, y], size, angle }: { middle: number[]; size: number; angle: number }) {
  return [u + Math.cos(angle) * size, y + Math.sin(angle) * size]
}

/** Where a ray from the middle leaves a convex outline */
function cast({ outline, middle: [u, y], angle }: { outline: number[][]; middle: number[]; angle: number }) {
  const [dx, dy] = [Math.cos(angle), Math.sin(angle)]
  let far = Infinity
  outline.forEach(([ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length]
    const [ex, ey] = [bx - ax, by - ay]
    const across = dx * ey - dy * ex
    if (Math.abs(across) < 1e-9) return
    const run = ((ax - u) * ey - (ay - y) * ex) / across
    if (run > 0) far = Math.min(far, run)
  })
  if (far === Infinity) throw new Error('A window of a cross gable has no edge in one direction')
  return [u + dx * far, y + dy * far]
}
