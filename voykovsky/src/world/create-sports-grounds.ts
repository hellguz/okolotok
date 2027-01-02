import { Color, Mesh, Vector3, type BufferGeometry, type Material } from 'three/webgpu'
import { MeshBuilder } from '../geometry/mesh-builder'
import type { Area, Point2, SportsGround } from './area'
import { groundHeight } from './ground-height'

/** Builder with the ground it draws on; points are metres along and across the middle of the ground */
interface Sheet { area: Area; builder: MeshBuilder; ground: SportsGround }
interface Band { points: Point2[]; from: number; to: number; layer: Layer; colour: Color }
/** Height above the terrain, and share of the way to the camera that keeps layers apart from afar */
interface Layer { lift: number; pull: number }

const rubber: Layer = { lift: 0.025, pull: 0.0015 }
const paint: Layer = { lift: 0.029, pull: 0.003 }
const white = new Color('#c9c8c0')
/** Metres; longer pieces would sink into the terrain */
const maxPiece = 1.25
const line = 0.05
const lane = 1.22
const lanes = 3
/** Free strip between the outer lines of a court and the edge of its rubber */
const margin = 0.7
const basketball = { hoop: 1.575, circle: 1.8, keyWide: 4.9, keyLong: 5.8, threeRadius: 6.75, threeSide: 0.9 }

/** Rubber surfaces and lines of running tracks and courts */
export function createSportsGrounds({ area, material, geometry = buildSportsGrounds(area) }: { area: Area; material: Material; geometry?: BufferGeometry }) {
  const mesh = new Mesh(geometry, material)
  mesh.receiveShadow = true
  return mesh
}

/** Their shape alone, which a worker can build */
export function buildSportsGrounds(area: Area) {
  const builder = new MeshBuilder()
  for (const ground of area.sports) {
    const sheet = { area, builder, ground }
    if (ground.kind === 'track') addTrack(sheet)
    else addCourt(sheet)
  }
  return builder.build()
}

/** Three lanes that run around the infield */
function addTrack(sheet: Sheet) {
  const { ground } = sheet
  const edge = roundRectangle(ground)
  const colour = new Color(ground.colour)
  for (let i = 0; i < lanes; i++) addBand({ sheet, band: { points: edge, from: -(i + 1) * lane, to: -i * lane, layer: rubber, colour } })
  for (let i = 0; i <= lanes; i++) {
    const inner = i === 0 ? line : i * lane
    addBand({ sheet, band: { points: edge, from: -inner, to: -inner + line, layer: paint, colour: white } })
  }
  const start = ground.width / 2
  addLine({ sheet, a: [0, start], b: [0, start - lanes * lane] })
}

function addCourt(sheet: Sheet) {
  const { length, width, kind, colour } = sheet.ground
  const rows = Math.ceil(width / maxPiece)
  for (let i = 0; i < rows; i++) {
    const [low, high] = [i, i + 1].map((k) => (width * k) / rows - width / 2)
    addBand({ sheet, band: { points: [[-length / 2, low], [length / 2, low]], from: low - high, to: 0, layer: rubber, colour: new Color(colour) } })
  }
  if (kind === 'plain') return
  const [endLine, sideLine] = kind === 'volleyball' ? [9, 4.5] : [length / 2 - margin, width / 2 - margin]
  addFrame({ sheet, from: [-endLine, -sideLine], to: [endLine, sideLine] })
  addLine({ sheet, a: [0, -sideLine], b: [0, sideLine] })
  for (const side of [-1, 1]) {
    if (kind === 'volleyball') addLine({ sheet, a: [side * 3, -sideLine], b: [side * 3, sideLine] })
    else addBasketballHalf({ sheet, side, endLine, sideLine })
  }
  if (kind === 'basketball') addLinePath({ sheet, points: arc({ middle: [0, 0], radius: basketball.circle, from: 0, to: Math.PI * 2 }) })
}

function addBasketballHalf({ sheet, side, endLine, sideLine }: { sheet: Sheet; side: number; endLine: number; sideLine: number }) {
  const { hoop, circle, keyWide, keyLong, threeRadius, threeSide } = basketball
  const facing = side > 0 ? Math.PI : 0
  const free = side * (endLine - keyLong)
  addLinePath({ sheet, points: [[side * endLine, -keyWide / 2], [free, -keyWide / 2], [free, keyWide / 2], [side * endLine, keyWide / 2]] })
  addLinePath({ sheet, points: arc({ middle: [free, 0], radius: circle, from: facing - Math.PI / 2, to: facing + Math.PI / 2 }) })
  const corner = Math.min(sideLine - threeSide, threeRadius)
  const reach = Math.asin(corner / threeRadius)
  const bow = arc({ middle: [side * (endLine - hoop), 0], radius: threeRadius, from: facing - reach, to: facing + reach })
  const [first, last] = [bow[0], bow[bow.length - 1]]
  addLinePath({ sheet, points: [[side * endLine, first[1]], ...bow, [side * endLine, last[1]]] })
}

function addFrame({ sheet, from: [a, b], to: [c, d] }: { sheet: Sheet; from: Point2; to: Point2 }) {
  addLinePath({ sheet, points: [[a, b], [c, b], [c, d], [a, d], [a, b]] })
}

function addLinePath({ sheet, points }: { sheet: Sheet; points: Point2[] }) {
  points.slice(1).forEach((b, i) => addLine({ sheet, a: points[i], b }))
}

function addLine({ sheet, a, b }: { sheet: Sheet; a: Point2; b: Point2 }) {
  addBand({ sheet, band: { points: [a, b], from: -line / 2, to: line / 2, layer: paint, colour: white } })
}

function arc({ middle: [a, b], radius, from, to }: { middle: Point2; radius: number; from: number; to: number }) {
  const count = Math.ceil(((to - from) * radius) / 0.4)
  return Array.from({ length: count + 1 }, (_, i): Point2 => {
    const angle = from + ((to - from) * i) / count
    return [a + Math.cos(angle) * radius, b + Math.sin(angle) * radius]
  })
}

/** Closed outline that turns from the along axis to the across axis */
function roundRectangle({ length, width, radius }: SportsGround) {
  const [a, b] = [length / 2 - radius, width / 2 - radius]
  const corners: Point2[] = [[a, b], [-a, b], [-a, -b], [a, -b]]
  const points = corners.flatMap((middle, i) => arc({ middle, radius, from: (i * Math.PI) / 2, to: ((i + 1) * Math.PI) / 2 }))
  return [...points, points[0]]
}

/** Strip beside a line; from and to are metres to the outside of an outline made by roundRectangle */
function addBand({ sheet, band: { points, from, to, layer, colour } }: { sheet: Sheet; band: Band }) {
  const isClosed = points.length > 2
  const last = points.length - 1
  for (let i = 0; i < last; i++) {
    const [a, b] = [points[i], points[i + 1]]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (length < 0.001) continue
    const [na, nb] = isClosed ? [outwards(points[i ? i - 1 : last - 1], b), outwards(a, points[i + 1 === last ? 1 : i + 2])] : [outwards(a, b), outwards(a, b)]
    const count = Math.ceil(length / maxPiece)
    for (let k = 0; k < count; k++) {
      const [s, t] = [k / count, (k + 1) / count]
      const at = (share: number, out: number) => place({ sheet, layer, a: mixed(a[0], b[0], share) + mixed(na[0], nb[0], share) * out, b: mixed(a[1], b[1], share) + mixed(na[1], nb[1], share) * out })
      sheet.builder.quad(at(s, from), at(t, from), at(t, to), at(s, to), [layer.pull, 0, layer.pull, 0], colour)
    }
  }
}

function mixed(a: number, b: number, share: number) {
  return a + (b - a) * share
}

/** Right-hand side of the way from one point to the next */
function outwards(a: Point2, b: Point2): Point2 {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  return [(b[1] - a[1]) / length, (a[0] - b[0]) / length]
}

function place({ sheet: { area, ground }, layer, a, b }: { sheet: Sheet; layer: Layer; a: number; b: number }) {
  const [x, z] = [ground.x + ground.dx * a - ground.dz * b, ground.z + ground.dz * a + ground.dx * b]
  return new Vector3(x, groundHeight({ area, x, z }) + layer.lift, z)
}
