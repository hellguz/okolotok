import { Color, Vector3 } from 'three/webgpu'
import { Face } from '../../geometry/face'
import type { Point2 } from '../area'
import { groundAt } from '../ground-at'
import { scatter } from '../scatter'
import type { RoofJob } from './add-town-roof'
import type { RoofGable, RoofLine } from './town-design'

const zinc = new Color('#878c8e')
const [tileLength, tileRadius] = [0.38, 0.11]
/** Half-round gutter in front of the eaves */
const gutter = 0.075
const pipe = 0.05
/** Fronts longer than this have a pipe at both ends */
const longFront = 13

/** Ridge and hip tiles, valleys, verge boards, gutters with their pipes and rails that hold back the snow */
export function addRoofEdges(job: RoofJob) {
  const { town: { roof: { lines, gables, skin } }, layers: { metal }, top } = job
  for (const line of lines) {
    const [a, b] = [0, 3].map((k) => new Vector3(line.points[k], top + line.points[k + 1], line.points[k + 2]))
    if (a.distanceTo(b) < 0.15) continue
    if (line.kind === 'ridge' || line.kind === 'hip') {
      if (skin === 'slate') metal.tube({ path: [a, b], radii: [0.06, 0.06], sides: 6, colour: zinc })
      else addRidgeTiles({ job, a, b })
    }
    if (line.kind === 'break') metal.tube({ path: [a, b], radii: [0.07, 0.07], sides: 6, colour: zinc })
    if (line.kind === 'valley') addValley({ job, a, b })
    if (line.kind === 'verge' && line.isFree) addVerge({ job, a, b, gables })
    if (line.kind === 'eaves' && line.isFree) addEaves({ job, line, a, b })
  }
}

/** Every tile is wider at one end and lies over the next one */
function addRidgeTiles({ job: { layers: { plaster: builder }, colours: { roof } }, a, b }: { job: RoofJob; a: Vector3; b: Vector3 }) {
  const count = Math.max(Math.round(a.distanceTo(b) / tileLength), 1)
  const path = Array.from({ length: count }, (_, i) => [i / count, (i + 0.94) / count]).flat().map((share) => a.clone().lerp(b, share).setY(a.y + (b.y - a.y) * share - 0.025))
  builder.tube({ path, radii: path.map((_, i) => (i % 2 ? tileRadius * 0.86 : tileRadius)), sides: 6, colour: roof })
}

function addValley({ job: { layers: { metal }, town: { roof: { lines } } }, a, b }: { job: RoofJob; a: Vector3; b: Vector3 }) {
  const across = new Vector3(b.z - a.z, 0, a.x - b.x).normalize().multiplyScalar(0.13)
  const rise = 0.13 * 0.7 * (lines.find(({ slope }) => slope)?.slope ?? 1) + 0.02
  for (const side of [-1, 1]) {
    const [c, d] = [a, b].map((p) => p.clone().addScaledVector(across, side).setY(p.y + rise))
    const [p, q] = [a, b].map((spot) => spot.clone().setY(spot.y + 0.02))
    metal.quad(p, q, d, c, [0, 0, 1, 1], zinc)
    metal.quad(q, p, c, d, [0, 0, 1, 1], zinc)
  }
}

/** Board along the sloping end of a roof and its underside */
function addVerge({ job: { layers: { plaster, metal }, colours: { trim } }, a, b, gables }: { job: RoofJob; a: Vector3; b: Vector3; gables: RoofGable[] }) {
  const out = findOut({ gables, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 })
  if (!out) return
  const down = new Vector3(0, -0.19, 0)
  const back = out.clone().multiplyScalar(-0.17)
  const right = new Vector3(out.z, 0, -out.x)
  const [p, q] = b.clone().sub(a).dot(right) > 0 ? [a, b] : [b, a]
  const length = p.distanceTo(q)
  const [r, s] = [p.clone().add(down), q.clone().add(down)]
  plaster.quad(r, s, q, p, [0, 0, length, 0.19], trim)
  plaster.quad(r.clone().add(back), s.clone().add(back), s, r, [0, 0, length, 0.17], trim)
  // metal strip over the ends of the tiles
  const [lift, far] = [new Vector3(0, 0.03, 0), out.clone().multiplyScalar(-0.09)]
  const [t, u] = [p.clone().add(lift), q.clone().add(lift)]
  metal.quad(t, u, u.clone().add(far), t.clone().add(far), [0, 0, 1, 0.1], zinc)
  metal.quad(p.clone().add(down.clone().multiplyScalar(0.3)).addScaledVector(out, 0.008), q.clone().add(down.clone().multiplyScalar(0.3)).addScaledVector(out, 0.008), u.clone().addScaledVector(out, 0.008), t.clone().addScaledVector(out, 0.008), [0, 0, 1, 0.1], zinc)
}

/** Way out of the gable next to a spot */
function findOut({ gables, x, z }: { gables: RoofGable[]; x: number; z: number }) {
  const near = gables.map(({ line: [ax, az, bx, bz] }) => {
    const length = Math.hypot(bx - ax, bz - az) || 1
    const out = new Vector3((bz - az) / length, 0, (ax - bx) / length)
    const along = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / length
    return { out, off: Math.abs((x - ax) * out.x + (z - az) * out.z) + Math.max(-along, along - length, 0) }
  }).sort((a, b) => a.off - b.off)[0]
  return near && near.off < 1 ? near.out : undefined
}

/** Where the wall below the eaves starts and ends, which reach past it at free ends */
function findCorners({ points, face }: { points: Point2[]; face: Face }) {
  const origin = face.point(0, 0, 0)
  const along = points.map(([x, z]) => new Vector3(x, 0, z).sub(origin)).filter((offset) => Math.abs(offset.dot(face.out)) < 0.4).map((offset) => offset.dot(face.right)).filter((u) => u > -0.4 && u < face.length + 0.4)
  return along.length > 1 ? [Math.max(Math.min(...along), 0), Math.min(Math.max(...along), face.length)] : [0, face.length]
}

/** Moves a pipe that would hang in front of a window to the nearest wall between two axes */
function findPier({ building: { rings }, town, face, u }: { building: RoofJob['building']; town: RoofJob['town']; face: Face; u: number }) {
  const spot = face.point(u, 0, 0)
  const { points } = rings[0]
  const piers = points.flatMap(([ax, az], edge) => {
    const [bx, bz] = points[(edge + 1) % points.length]
    const from = new Vector3(ax, 0, az)
    const along = new Vector3(bx, 0, bz).sub(from)
    const length = along.length()
    const { axes } = town.walls[0][edge]
    if (!axes || length < 0.6) return []
    const at = spot.clone().sub(from).dot(along) / length
    const off = spot.distanceTo(from.clone().addScaledVector(along, at / length))
    if (off > 0.4 || at < 0 || at > length) return []
    const pier = Math.min(Math.max(Math.round(at / length * axes) * length / axes, 0.16), length - 0.16)
    return [from.addScaledVector(along, pier / length)]
  })
  return piers.length ? piers[0].sub(face.point(0, 0, 0)).dot(face.right) : u
}

function addEaves({ job, line: { slope = 1, isStreet }, a, b }: { job: RoofJob; line: RoofLine; a: Vector3; b: Vector3 }) {
  const { area, layers: { metal }, town, town: { roof: { start, skin }, style }, building, building: { id, rings }, top } = job
  const reach = -start / slope
  const edge = new Face({ from: b, to: a })
  // the face of the wall lies behind the eaves
  const face = new Face({ from: edge.point(0, 0, -reach), to: edge.point(edge.length, 0, -reach) })
  const y = top + start - 0.02
  if (face.length < 0.6) return
  metal.tube({ path: [face.point(0, y, reach + gutter * 0.8), face.point(face.length, y, reach + gutter * 0.8)], radii: [gutter, gutter], sides: 8, colour: zinc })
  if (face.length < 2.5) return
  const [first, last] = findCorners({ points: rings[0].points, face })
  const ends = face.length > longFront ? [0, 1] : [scatter(id % 9973, 91) < 0.5 ? 0 : 1]
  for (const end of ends) {
    const u = findPier({ building, town, face, u: end ? last - 0.16 : first + 0.16 })
    const ground = groundAt({ area, face }, u)
    const out = 0.12
    metal.tube({ path: [[y - 0.03, reach + gutter * 0.8], [y - 0.16, reach + gutter * 0.8], [y - 0.3 - reach * 0.7, out], [ground + 0.25, out], [ground + 0.06, out + 0.14]].map(([h, d]) => face.point(u, h, d)), radii: [pipe * 1.5, pipe, pipe, pipe, pipe], sides: 7, colour: zinc })
    metal.isFine = true
    for (let h = ground + 1.7; h < y - 1.2; h += 2.1) face.box({ builder: metal, min: [u - 0.07, h, 0], max: [u + 0.07, h + 0.04, out + 0.065], colour: zinc })
    metal.isFine = false
  }
  if (!isStreet || slope < 0.55 || slope > 1.9 || skin === 'roof' || style === 'outbuilding' || face.length < 2) return
  // snow rail half a metre up the slope
  const inside = 0.45
  const [low, d] = [top + start + inside * slope, reach - inside]
  for (const lift of [0.08, 0.19]) metal.tube({ path: [face.point(0.3, low + lift, d), face.point(face.length - 0.3, low + lift, d)], radii: [0.014, 0.014], sides: 4, colour: zinc })
  metal.isFine = true
  const count = Math.max(Math.round(face.length / 0.9), 1)
  for (let i = 0; i <= count; i++) {
    const u = 0.3 + ((face.length - 0.6) * i) / count
    face.box({ builder: metal, min: [u - 0.012, low - 0.06, d - 0.012], max: [u + 0.012, low + 0.21, d + 0.012], colour: zinc, hasBack: true })
  }
  metal.isFine = false
}
