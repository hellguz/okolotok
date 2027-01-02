import { BufferAttribute, BufferGeometry, Color, Vector3, type InterleavedBufferAttribute } from 'three/webgpu'
import { createTownShape, type TownShape } from '../culling/town-shape'
import { MeshBuilder } from '../geometry/mesh-builder'
import { addArrow } from './add-arrow'
import type { Area, Point2 } from './area'
import { buildBackdrop } from './create-backdrop'
import { cellSize, createGroundLines, outerSteps, type GroundLines } from './create-ground-lines'
import { buildSportsGrounds } from './create-sports-grounds'
import { FineGround } from './fine-ground'
import { groundHeight } from './ground-height'
import { curbHalf, kerbHeight, ramp, verge } from './kerb-height'
import { toPlainGeometry, type PlainGeometry } from './plain-geometry'

/** Metres beyond the edge over which the detailed ground goes on before the plain backdrop begins */
const usualLawnReach = 80
const rampStep = 0.6
const curbColour = new Color('#95928b')
const white = new Color('#ffffff')
const yellow = new Color('#f2b53a')

export type GroundLayer = 'terrain' | 'kerbs' | 'paintedKerbs' | 'verges' | 'marks'

/** The ground as numbers, ready for createGround: sorted shapes for what lies in the mapped area, and plain ones for the surroundings, the sports grounds and the backdrop */
export interface GroundShapes {
  layers: { name: GroundLayer; shape: TownShape }[]
  surroundings: PlainGeometry
  sports: PlainGeometry
  backdrop: { roads: PlainGeometry; blocks: PlainGeometry | undefined; houses: PlainGeometry | undefined; skyline: PlainGeometry | undefined }
}

/** Terrain surface, raised curbs, road markings and what lies beyond the mapped area. Needs neither the page nor the graphics chip, so it runs in a worker (background/shape-tasks.ts) */
export function buildGround({ area }: { area: Area }): GroundShapes {
  const lines = createGroundLines(area)
  const { near, far } = createTerrain({ area, lines })
  const [plainCurbs, paintedCurbs] = createCurbs(area)
  const builders: [GroundLayer, MeshBuilder][] = [['kerbs', plainCurbs], ['paintedKerbs', paintedCurbs], ['verges', createVerges(area)], ['marks', createMarks(area)]]
  const { roads, blocks, houses, skyline } = buildBackdrop({ area, lines })
  return {
    // the ground lies nearly level and mirrors when it is wet
    layers: [{ name: 'terrain', shape: createTownShape({ builder: near, hasFineNormals: true }) }, ...builders.flatMap(([name, builder]) => (builder.isEmpty ? [] : [{ name, shape: createTownShape({ builder, hasFineNormals: name === 'verges' }) }]))],
    surroundings: toPlainGeometry(far),
    sports: toPlainGeometry(buildSportsGrounds(area)),
    backdrop: { roads: toPlainGeometry(roads), blocks: blocks && toPlainGeometry(blocks), houses: houses && toPlainGeometry(houses), skyline: skyline && toPlainGeometry(skyline) },
  }
}

/** Even grid over the mapped area with a coarse margin that runs on into the haze */
function createTerrain({ area, lines: { xs, zs } }: { area: Area; lines: GroundLines }) {
  const positions = new Float32Array(xs.length * zs.length * 3)
  const nearIndices: number[] = []
  const farIndices: number[] = []
  const holeIndices: number[] = []
  const fineGround = new FineGround({ area, cellSize })
  const plainRings = countPlainRings(area)
  zs.forEach((z, r) => {
    xs.forEach((x, c) => {
      const i = r * xs.length + c
      positions.set([x, groundHeight({ area, x, z }), z], i * 3)
      const isFar = Math.min(r, c, zs.length - 2 - r, xs.length - 2 - c) < plainRings
      if (r === zs.length - 1 || c === xs.length - 1) return
      const isFine = !isFar && fineGround.takeCell({ x, z })
      const indices = isFar ? farIndices : isFine ? holeIndices : nearIndices
      indices.push(i, i + xs.length, i + 1, i + 1, i + xs.length, i + xs.length + 1)
    })
  })
  const far = new BufferGeometry()
  const position = new BufferAttribute(positions, 3)
  far.setAttribute('position', position)
  far.setIndex([...nearIndices, ...holeIndices, ...farIndices])
  // all parts share the normals of the whole surface, so no seam shows between them
  far.computeVertexNormals()
  far.setIndex(farIndices)
  const normal = far.getAttribute('normal')
  if (!(normal instanceof BufferAttribute)) throw new Error('The ground has no normals')
  const near = joinSurfaces({ coarse: { position, normal, indices: nearIndices }, fine: fineGround.build() })
  return { near: { collect: () => near }, far }
}

/** The outermost rings that are part of the plain backdrop instead of the detailed ground */
function countPlainRings(area: Area) {
  const reach = area.beyond.lawnReach ?? usualLawnReach
  return outerSteps.filter((step) => step > reach).length
}

/** The coarse grid and the dense squares in its holes as one shape */
function joinSurfaces({ coarse, fine }: { coarse: { position: BufferAttribute; normal: BufferAttribute; indices: number[] }; fine: BufferGeometry }) {
  const first = coarse.position.count
  const attributes = {
    position: joinAttributes(coarse.position, fine.getAttribute('position')),
    normal: joinAttributes(coarse.normal, fine.getAttribute('normal')),
  }
  const dense = Array.from(fine.getIndex()?.array ?? [], (i) => first + i)
  return { attributes, near: new Uint32Array([...coarse.indices, ...dense]), far: new Uint32Array() }
}

function joinAttributes(first: BufferAttribute, second: BufferAttribute | InterleavedBufferAttribute) {
  const all = new Float32Array(first.array.length + second.array.length)
  all.set(first.array)
  all.set(second.array, first.array.length)
  return new BufferAttribute(all, first.itemSize)
}

/** Plain and painted kerbs */
function createCurbs(area: Area) {
  const plain = new MeshBuilder()
  const painted = new MeshBuilder()
  for (const points of area.curbs) {
    const line = followCurb({ area, points })
    let distance = 0
    for (let i = 1; i < line.length; i++) distance = addCurb({ area, builder: isPainted(area, line[i - 1]) && isPainted(area, line[i]) ? painted : plain, line, i, distance })
    addCurbEnds({ area, builder: isPainted(area, line[0]) ? painted : plain, line })
  }
  return [plain, painted]
}

function isPainted(area: Area, [x, z]: Point2) {
  const [isInYard, isPlain] = [area.paintedYards, area.plainKerbs].map((circles) => circles.some(([cx, cz, radius]) => Math.hypot(x - cx, z - cz) < radius))
  return isInYard && !isPlain
}

/** Kerb line with more points where a ramp bends it */
function followCurb({ area, points }: { area: Area; points: Point2[] }) {
  const line = followGround(points, cellSize)
  const pieces = line.slice(1).flatMap((b, i) => (area.street.ramps.some(([x, z]) => Math.hypot(x - b[0], z - b[1]) < ramp.far + cellSize) ? followGround([line[i], b], rampStep).slice(1) : [b]))
  return [line[0], ...pieces]
}

function addCurb({ area, builder, line, i, distance }: { area: Area; builder: MeshBuilder; line: Point2[]; i: number; distance: number }) {
  const [a, b] = [line[i - 1], line[i]]
  const offsets = [curbOffset(line, i - 1), curbOffset(line, i)]
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const [al, ar, bl, br] = [
    onGround(area, a[0] + offsets[0].x, a[1] + offsets[0].z), onGround(area, a[0] - offsets[0].x, a[1] - offsets[0].z),
    onGround(area, b[0] + offsets[1].x, b[1] + offsets[1].z), onGround(area, b[0] - offsets[1].x, b[1] - offsets[1].z),
  ]
  const [upA, upB] = [a, b].map((p) => new Vector3(0, kerbHeight(area, p), 0))
  const down = new Vector3(0, -0.15, 0)
  const [u0, u1] = [distance, distance + length]
  builder.quad(al.clone().add(upA), ar.clone().add(upA), br.clone().add(upB), bl.clone().add(upB), [u0, 0.2, u1, 0.35], curbColour)
  builder.quad(ar.clone().add(down), br.clone().add(down), br.clone().add(upB), ar.clone().add(upA), [u0, 0.4, u1, 0.7], curbColour)
  builder.quad(bl.clone().add(down), al.clone().add(down), al.clone().add(upA), bl.clone().add(upB), [u0, 0.4, u1, 0.7], curbColour)
  return u1
}

/** Closes the hollow ends of a kerb that does not run in a ring */
function addCurbEnds({ area, builder, line }: { area: Area; builder: MeshBuilder; line: Point2[] }) {
  const last = line.length - 1
  if (Math.hypot(line[0][0] - line[last][0], line[0][1] - line[last][1]) < curbHalf) return
  for (const [i, hand] of [[0, -1], [last, 1]]) {
    const [x, z] = line[i]
    const side = curbOffset(line, i).multiplyScalar(hand)
    const [left, right] = [onGround(area, x + side.x, z + side.z), onGround(area, x - side.x, z - side.z)]
    const up = new Vector3(0, kerbHeight(area, line[i]), 0)
    const down = new Vector3(0, -0.15, 0)
    builder.quad(left.clone().add(down), right.clone().add(down), right.clone().add(up), left.clone().add(up), [0, 0.4, curbHalf * 2, 0.7], curbColour)
  }
}

/** The same line in pieces no longer than the terrain grid, or a long straight curb sinks into the ground between its ends */
function followGround(line: Point2[], step: number): Point2[] {
  const pieces = line.slice(1).flatMap((b, i) => {
    const a = line[i]
    const count = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)
    return Array.from({ length: count }, (_, k): Point2 => [a[0] + ((b[0] - a[0]) * (k + 1)) / count, a[1] + ((b[1] - a[1]) * (k + 1)) / count])
  })
  return [line[0], ...pieces]
}

/** Lawns and pavements lie level with the top of the curb and slope down behind it */
function createVerges(area: Area) {
  const builder = new MeshBuilder()
  for (const points of area.curbs) {
    const line = followCurb({ area, points })
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]]
      const [ao, bo] = [curbOffset(line, i - 1), curbOffset(line, i)]
      const corners = [[a, ao, 1, kerbHeight(area, a) - verge.below], [b, bo, 1, kerbHeight(area, b) - verge.below], [b, bo, verge.width / curbHalf, verge.end], [a, ao, verge.width / curbHalf, verge.end]] satisfies [Point2, Vector3, number, number][]
      const [near, nearNext, farNext, far] = corners.map(([p, offset, scale, y]) => onGround(area, p[0] - offset.x * scale, p[1] - offset.z * scale).add(new Vector3(0, y, 0)))
      builder.quad(near, nearNext, farNext, far, [0, 0, 1, 1], white)
    }
  }
  return builder
}

function curbOffset(line: Point2[], i: number) {
  const [before, after] = [line[Math.max(i - 1, 0)], line[Math.min(i + 1, line.length - 1)]]
  return new Vector3(-(after[1] - before[1]), 0, after[0] - before[0]).normalize().multiplyScalar(curbHalf)
}

function createMarks(area: Area) {
  const builder = new MeshBuilder()
  for (const [x, z, dx, dz, length, width, isYellow] of area.marks) {
    const corner = ([along, across]: number[]) => onGround(area, x + dx * along - dz * across, z + dz * along + dx * across).add(new Vector3(0, 0.012, 0))
    const [l, w] = [length / 2, width / 2]
    builder.quad(corner([-l, w]), corner([l, w]), corner([l, -w]), corner([-l, -w]), [0, 0, length, width], isYellow ? yellow : white)
  }
  for (const arrow of area.arrows) addArrow({ area, builder, arrow, colour: white })
  return builder
}

function onGround(area: Area, x: number, z: number) {
  return new Vector3(x, groundHeight({ area, x, z }), z)
}
