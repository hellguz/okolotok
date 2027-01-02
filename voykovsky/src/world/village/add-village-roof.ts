import { Color, Vector3 } from 'three/webgpu'
import type { Layers } from '../facade-job'
import { findRoofPlanes, type RoofPlane } from './find-roof-planes'
import type { HousePart } from './plan-village-house'
import type { VillageRoofSkin } from './village-house'

const soffit = new Color('#8d8068')
const thickness = 0.09

/** Covering with its overhangs, boards along the edges, ridge cap and gutters */
export function addVillageRoof({ layers, part, skin, colour, trim, hasGutter }: { layers: Layers; part: HousePart; skin: VillageRoofSkin; colour: Color; trim: Color; hasGutter: boolean }) {
  const isMain = part.role === 'main'
  const planes = findRoofPlanes({ part, eavesOut: isMain ? 0.45 : 0.28, gableOut: isMain ? 0.4 : 0.2 })
  planes.forEach((plane, i) => {
    addCover({ layers, plane, skin, colour })
    addUnderside({ layers, plane })
    const [a, b, c, d] = plane.corners
    const isLow = part.form !== 'broken' || i === 0 || i === planes.length - 1
    if (isLow) addEdge({ layers, from: a, to: b, colour: trim, height: 0.15 })
    if (hasGutter && isLow) addGutter({ layers, from: a, to: b, colour: trim })
    if (part.form === 'hip') return
    addEdge({ layers, from: b, to: c, colour: trim, height: 0.17 })
    addEdge({ layers, from: d, to: a, colour: trim, height: 0.17 })
  })
  for (const [from, to] of findRidges({ part, planes })) layers.metal.tube({ path: [from, to].map((point) => point.clone().setY(point.y + thickness - 0.02)), radii: [0.085, 0.085], sides: 6, colour: colour.clone().multiplyScalar(0.9) })
}

function findRidges({ part: { form }, planes }: { part: HousePart; planes: RoofPlane[] }) {
  if (form === 'lean') return []
  if (form !== 'hip') return [[planes[planes.length / 2 - 1].corners[3], planes[planes.length / 2 - 1].corners[2]]]
  const [a, b, q, p] = planes[0].corners
  const [c, d] = planes[2].corners
  return [[p, q], [a, p], [b, q], [c, q], [d, p]]
}

/** The scans have v = 0 at the eaves and run up the slope */
function addCover({ layers, plane: { corners, length, rise }, skin, colour }: { layers: Layers; plane: RoofPlane; skin: VillageRoofSkin; colour: Color }) {
  const raised = corners.map((point) => point.clone().setY(point.y + thickness))
  if (raised.length === 3) return layers[skin].triangle(raised[0], raised[1], raised[2], colour, [0, 0, length, 0, length / 2, rise])
  const [a, b, c, d] = raised
  const along = new Vector3().subVectors(b, a).normalize()
  const [cu, du] = [c, d].map((point) => point.clone().sub(a).dot(along))
  layers[skin].triangle(a, b, c, colour, [0, 0, length, 0, cu, rise])
  layers[skin].triangle(a, c, d, colour, [0, 0, cu, rise, du, rise])
}

function addUnderside({ layers, plane: { corners, length, rise } }: { layers: Layers; plane: RoofPlane }) {
  if (corners.length === 3) return layers.boards.triangle(corners[0], corners[2], corners[1], soffit, [0, 0, length / 2, rise, length, 0])
  const [a, b, c, d] = corners
  layers.boards.quad(b, a, d, c, [0, 0, length, rise], soffit)
}

/** Board that hangs from the edge of the roof, thick enough to be seen from both sides */
function addEdge({ layers: { boards }, from, to, colour, height }: { layers: Layers; from: Vector3; to: Vector3; colour: Color; height: number }) {
  const length = from.distanceTo(to)
  const side = new Vector3().subVectors(to, from).setY(0).normalize()
  const inward = new Vector3(side.z, 0, -side.x).multiplyScalar(0.03)
  const [top, low] = [thickness + 0.01, thickness - height]
  const [a, b, c, d] = [from.clone(), to.clone(), to.clone(), from.clone()]
  for (const [point, lift] of [[a, low], [b, low], [c, top], [d, top]] satisfies [Vector3, number][]) point.y += lift
  boards.quad(a, b, c, d, [0, 0, length, height], colour)
  const [e, f, g, h] = [a, b, c, d].map((point) => point.clone().add(inward))
  boards.quad(f, e, h, g, [0, 0, length, height], colour)
  boards.quad(e, f, b, a, [0, 0, length, 0.03], colour)
  boards.quad(d, c, g, h, [0, 0, length, 0.03], colour)
}

function addGutter({ layers: { metal }, from, to, colour }: { layers: Layers; from: Vector3; to: Vector3; colour: Color }) {
  const side = new Vector3().subVectors(to, from).setY(0).normalize()
  const out = new Vector3(-side.z, 0, side.x).multiplyScalar(0.06)
  metal.tube({ path: [from, to].map((point) => point.clone().add(out).setY(point.y - 0.01)), radii: [0.06, 0.06], sides: 6, colour })
}
