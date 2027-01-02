import { Box3, BufferAttribute, BufferGeometry, Color, Sphere, Vector3 } from 'three/webgpu'
import { NumberList } from './number-list'

const edgeA = new Vector3()
const edgeB = new Vector3()
const normal = new Vector3()
/** Bars thinner than this vanish from afar */
const fineSize = 0.075
/** Sides of boxes narrower than this are about half a pixel where the remote version is shown */
const smallSize = 0.12
/** Round things thinner than this get four sides in the remote version */
const slimSize = 0.5
/** More than there are map cells from west to east, so that every cell has its own number */
const cellRows = 100000
/** Corners that a new builder has room for */
const firstRoom = 64
/** Corners and sizes of the box that is being added: quad reads them at once, so one set serves all boxes */
const boxCorners = Array.from({ length: 8 }, () => new Vector3())
const lift = new Vector3()
const boxUv = [0, 0, 0, 0]

/** Collects coloured quads and triangles into one geometry */
export class MeshBuilder {
  private positions = new Float32Array(firstRoom * 3)
  private normals: Float32Array
  private uvs: Float32Array
  private colours = new Float32Array(firstRoom * 3)
  /** Corners that are there, and those that fit into the lists as they are */
  private count = 0
  private room = firstRoom
  private indices = new NumberList((size) => new Uint32Array(size))
  private farIndices = new NumberList((size) => new Uint32Array(size))
  private remoteIndices = new NumberList((size) => new Uint32Array(size))
  /** Set while adding parts that are too small to see from afar */
  isFine = false
  /** Set while adding parts that the remote version does without */
  isSmall = false
  private readonly isFaceted: boolean

  /** isFaceted is for materials that read no picture places and light every face by its own slope, which the graphics chip finds by itself: corners then have neither normals nor picture places, and those of faces that meet can be welded, see culling/weld-corners.ts */
  constructor({ isFaceted = false }: { isFaceted?: boolean } = {}) {
    this.isFaceted = isFaceted
    this.normals = new Float32Array(isFaceted ? 0 : firstRoom * 3)
    this.uvs = new Float32Array(isFaceted ? 0 : firstRoom * 2)
  }

  get isEmpty() {
    return this.indices.length === 0
  }

  /** Counter-clockwise quad; uv holds u0, v0, u1, v1; returns the number of its first vertex */
  quad(a: Vector3, b: Vector3, c: Vector3, d: Vector3, uv: number[], colour: Color) {
    const start = this.count
    if (!this.isFaceted) normal.crossVectors(edgeA.subVectors(b, a), edgeB.subVectors(d, a)).normalize()
    this.vertex(a, uv[0], uv[1], colour)
    this.vertex(b, uv[2], uv[1], colour)
    this.vertex(c, uv[2], uv[3], colour)
    this.vertex(d, uv[0], uv[3], colour)
    addTriangle(this.indices, start, start + 1, start + 2)
    addTriangle(this.indices, start, start + 2, start + 3)
    if (!this.isFine) this.farQuad(start, start + 1, start + 2, start + 3)
    if (!this.isFine && !this.isSmall) this.remoteQuad(start, start + 1, start + 2, start + 3)
    return start
  }

  /** Quad that only the remote version shows, in place of small parts */
  standIn(a: Vector3, b: Vector3, c: Vector3, d: Vector3, uv: number[], colour: Color) {
    const start = this.count
    normal.crossVectors(edgeA.subVectors(b, a), edgeB.subVectors(d, a)).normalize()
    this.vertex(a, uv[0], uv[1], colour)
    this.vertex(b, uv[2], uv[1], colour)
    this.vertex(c, uv[2], uv[3], colour)
    this.vertex(d, uv[0], uv[3], colour)
    this.remoteQuad(start, start + 1, start + 2, start + 3)
  }

  /** The same between existing vertices */
  remoteQuad(a: number, b: number, c: number, d: number) {
    addTriangle(this.remoteIndices, a, b, c)
    addTriangle(this.remoteIndices, a, c, d)
  }

  /** Quad between existing vertices that stands in for fine parts from afar */
  farQuad(a: number, b: number, c: number, d: number) {
    addTriangle(this.farIndices, a, b, c)
    addTriangle(this.farIndices, a, c, d)
  }

  /** uv holds u and v of each corner; without it the map is laid flat from above */
  triangle(a: Vector3, b: Vector3, c: Vector3, colour: Color, uv = [a.x, a.z, b.x, b.z, c.x, c.z]) {
    const start = this.count
    normal.crossVectors(edgeA.subVectors(b, a), edgeB.subVectors(c, a)).normalize()
    this.vertex(a, uv[0], uv[1], colour)
    this.vertex(b, uv[2], uv[3], colour)
    this.vertex(c, uv[4], uv[5], colour)
    addTriangle(this.indices, start, start + 1, start + 2)
    if (!this.isFine) addTriangle(this.farIndices, start, start + 1, start + 2)
    if (!this.isFine && !this.isSmall) addTriangle(this.remoteIndices, start, start + 1, start + 2)
  }

  /** Box between two corners in the frame given by origin, right and out axes */
  box({ origin, right, out, min, max, colour, hasBack = true }: { origin: Vector3; right: Vector3; out: Vector3; min: number[]; max: number[]; colour: Color; hasBack?: boolean }) {
    const corners = boxCorners
    for (let i = 0; i < 8; i++) corners[i].copy(origin).addScaledVector(right, i & 1 ? max[0] : min[0]).addScaledVector(out, i & 4 ? max[2] : min[2]).add(lift.set(0, i & 2 ? max[1] : min[1], 0))
    const w = max[0] - min[0]
    const h = max[1] - min[1]
    const d = max[2] - min[2]
    const { isFine: wasFine, isSmall: wasSmall } = this
    // thin in two directions
    this.isFine ||= [w, h, d].filter((side) => side < fineSize).length > 1
    this.isSmall = wasSmall || Math.min(w, h) < smallSize
    boxUv[2] = w
    boxUv[3] = h
    this.quad(corners[4], corners[5], corners[7], corners[6], boxUv, colour)
    if (hasBack) this.quad(corners[1], corners[0], corners[2], corners[3], boxUv, colour)
    this.isSmall = wasSmall || Math.min(d, h) < smallSize
    boxUv[2] = d
    this.quad(corners[5], corners[1], corners[3], corners[7], boxUv, colour)
    this.quad(corners[0], corners[4], corners[6], corners[2], boxUv, colour)
    this.isSmall = wasSmall || Math.min(w, d) < smallSize
    boxUv[2] = w
    boxUv[3] = d
    this.quad(corners[6], corners[7], corners[3], corners[2], boxUv, colour)
    this.quad(corners[0], corners[1], corners[5], corners[4], boxUv, colour)
    this.isFine = wasFine
    this.isSmall = wasSmall
  }

  /** Round bar along a path; radii are given per path point */
  tube({ path, radii, sides = 8, colour }: { path: Vector3[]; radii: number[]; sides?: number; colour: Color }) {
    const rings = path.map((point, i) => createRing({ path, i, point, radius: radii[i], sides }))
    const { isFine: wasFine, isSmall: wasSmall } = this
    const widest = Math.max(...radii) * 2
    const hasRemote = !wasFine && !wasSmall && widest >= smallSize
    const isSlim = hasRemote && widest < slimSize && sides > 4
    this.isFine ||= widest < fineSize
    this.isSmall ||= !hasRemote || isSlim
    let distance = 0
    for (let i = 1; i < path.length; i++) {
      const next = distance + path[i].distanceTo(path[i - 1])
      const [a, b] = [rings[i - 1], rings[i]]
      const first = this.countVertices()
      for (let k = 0; k < sides; k++) {
        const j = (k + 1) % sides
        this.quad(a[k], a[j], b[j], b[k], [k / sides, distance, (k + 1) / sides, next], colour)
      }
      if (isSlim) for (let k = 0; k < 4; k++) {
        const [from, to] = [first + Math.floor((k * sides) / 4) * 4, first + (Math.floor(((k + 1) * sides) / 4) % sides) * 4]
        this.remoteQuad(from, to, to + 3, from + 3)
      }
      distance = next
    }
    this.isFine = wasFine
    this.isSmall = wasSmall
  }

  /** Line for createCableMaterial, which gives it its width: the normal holds the direction, uv the side (-1 or 1) and the radius */
  line({ path, radius, colour }: { path: Vector3[]; radius: number; colour: Color }) {
    if (this.isFaceted) throw new Error('A line needs normals and picture places, which a faceted builder leaves out')
    const start = this.countVertices()
    path.forEach((point, i) => {
      normal.subVectors(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]).normalize()
      this.vertex(point, -1, radius, colour)
      this.vertex(point, 1, radius, colour)
      if (i === 0) return
      const at = start + i * 2
      for (const list of [this.indices, this.farIndices]) {
        addTriangle(list, at - 2, at - 1, at + 1)
        addTriangle(list, at - 2, at + 1, at)
      }
    })
  }

  /** Smoothly shaded surface through rows of points; the map lies in metres along the first row and the first column, isClosed joins the ends of every row */
  grid({ points, colour, isClosed = false, turn }: { points: Vector3[][]; colour: Color; isClosed?: boolean; turn?: number }) {
    const rows = isClosed ? points.map((row) => [...row, row[0]]) : points
    const width = rows[0].length
    const start = this.count
    const normals = rows.map((row) => row.map(() => new Vector3()))
    for (let i = 1; i < rows.length; i++) for (let k = 1; k < width; k++) {
      const [a, b, c, d] = [rows[i - 1][k - 1], rows[i - 1][k], rows[i][k], rows[i][k - 1]]
      normal.crossVectors(edgeA.subVectors(c, a), edgeB.subVectors(d, b))
      for (const at of [normals[i - 1][k - 1], normals[i - 1][k], normals[i][k], normals[i][k - 1]]) at.add(normal)
      const corner = start + (i - 1) * width + k - 1
      for (const list of this.isFine ? [this.indices] : [this.indices, this.farIndices]) {
        addTriangle(list, corner, corner + 1, corner + width + 1)
        addTriangle(list, corner, corner + width + 1, corner + width)
      }
    }
    if (!this.isFine && !this.isSmall) this.addRemoteGrid({ rows, start, isClosed })
    // round bodies count along their widest row, or the pattern would lean over where they get narrow, as grain does in wood
    const lengths = isClosed ? rows.map(measureRow) : []
    const widest = Math.max(0, ...lengths)
    const [cos, sin] = [Math.cos(turn ?? 0), Math.sin(turn ?? 0)]
    let v = 0
    rows.forEach((row, i) => {
      const stretch = lengths[i] > 0 ? widest / lengths[i] : 1
      if (i > 0) v += row[0].distanceTo(rows[i - 1][0])
      if (isClosed) normals[i][width - 1].copy(normals[i][0].add(normals[i][width - 1]))
      let u = 0
      row.forEach((point, k) => {
        if (k > 0) u += point.distanceTo(row[k - 1]) * stretch
        normal.copy(normals[i][k]).normalize()
        if (turn === undefined) this.vertex(point, u, v, colour)
        else this.vertex(point, point.x * cos + point.z * sin, point.z * cos - point.x * sin, colour)
      })
    })
  }

  /** The same surface; slim pipes keep only four of their sides */
  private addRemoteGrid({ rows, start, isClosed }: { rows: Vector3[][]; start: number; isClosed: boolean }) {
    const width = rows[0].length
    const half = Math.floor(width / 2)
    const isSlim = isClosed && width > 5 && (width - 1) % 4 === 0 && rows.every((row) => row[0].distanceTo(row[half]) < slimSize)
    const step = isSlim ? (width - 1) / 4 : 1
    for (let i = 1; i < rows.length; i++) for (let k = 0; k + step < width; k += step) {
      const corner = start + (i - 1) * width + k
      this.remoteQuad(corner, corner + step, corner + width + step, corner + width)
    }
  }

  countVertices() {
    return this.count
  }

  /** Gives all vertices from one on the same place in the map */
  setUv({ from, u, v }: { from: number; u: number; v: number }) {
    if (this.isFaceted) return
    for (let i = from * 2; i < this.count * 2; i += 2) {
      this.uvs[i] = u
      this.uvs[i + 1] = v
    }
  }

  build() {
    return createGeometry({ attributes: this.createAttributes(), index: new BufferAttribute(this.indices.toArray(), 1) })
  }

  /** All vertices and both lists of triangles, for meshes that sort them on their own. Normals and colours are still a part of the lists of the builder, as such meshes pack them anyway, see culling/pack-attributes.ts */
  collect() {
    return { attributes: this.createAttributes({ isPacked: true }), near: this.indices.toArray(), far: this.farIndices.toArray(), remote: this.remoteIndices.toArray() }
  }

  /** The same vertices split into square map cells, each once in full and once without the fine parts; farAll holds the simple version of all cells in one */
  buildCells(size: number) {
    const attributes = this.createAttributes()
    const near = this.sortIntoCells(this.indices, size)
    const far = this.sortIntoCells(this.farIndices, size)
    const farIndex = new BufferAttribute(new Uint32Array(this.farIndices.length), 1)
    let start = 0
    const cells = [...near].map(([key, indices]) => {
      const sphere = this.measure(indices)
      const own = far.get(key) ?? []
      farIndex.array.set(own, start)
      const cell = { sphere, near: createGeometry({ attributes, index: createIndex(indices), sphere }), far: createGeometry({ attributes, index: farIndex, sphere, range: [start, own.length] }) }
      start += own.length
      return cell
    })
    return { cells, farAll: createGeometry({ attributes, index: farIndex, sphere: this.measure(this.farIndices.toArray()), range: [0, start] }) }
  }

  private sortIntoCells(list: NumberList<Uint32Array>, size: number) {
    const cells = new Map<number, number[]>()
    const { positions } = this
    const { values: indices, length } = list
    for (let i = 0; i < length; i += 3) {
      const at = indices[i] * 3
      const key = Math.floor(positions[at] / size) * cellRows + Math.floor(positions[at + 2] / size)
      let cell = cells.get(key)
      if (!cell) cells.set(key, cell = [])
      cell.push(indices[i], indices[i + 1], indices[i + 2])
    }
    return cells
  }

  private measure(indices: ArrayLike<number>) {
    const { positions } = this
    const box = new Box3()
    for (let i = 0; i < indices.length; i++) box.expandByPoint(normal.fromArray(positions, indices[i] * 3))
    return box.getBoundingSphere(new Sphere())
  }

  private createAttributes({ isPacked = false } = {}): Record<string, BufferAttribute> {
    const { count } = this
    const [normals, colours] = [this.normals, this.colours].map((list) => (isPacked ? list.subarray(0, count * 3) : list.slice(0, count * 3)))
    const [position, color] = [new BufferAttribute(this.positions.slice(0, count * 3), 3), new BufferAttribute(colours, 3)]
    if (this.isFaceted) return { position, color }
    return { position, normal: new BufferAttribute(normals, 3), uv: new BufferAttribute(this.uvs.slice(0, count * 2), 2), color }
  }

  /** All four lists at once, so that a corner asks for room only once */
  private grow() {
    this.room *= 2
    this.positions = enlarge(this.positions)
    this.colours = enlarge(this.colours)
    if (this.isFaceted) return
    this.normals = enlarge(this.normals)
    this.uvs = enlarge(this.uvs)
  }

  private vertex(p: Vector3, u: number, v: number, colour: Color) {
    if (this.count === this.room) this.grow()
    const at = this.count * 3
    const pair = this.count * 2
    this.count++
    const { positions, normals, colours, uvs } = this
    positions[at] = p.x
    positions[at + 1] = p.y
    positions[at + 2] = p.z
    colours[at] = colour.r
    colours[at + 1] = colour.g
    colours[at + 2] = colour.b
    if (this.isFaceted) return
    normals[at] = normal.x
    normals[at + 1] = normal.y
    normals[at + 2] = normal.z
    uvs[pair] = u
    uvs[pair + 1] = v
  }
}

function enlarge(list: Float32Array) {
  const larger = new Float32Array(list.length * 2)
  larger.set(list)
  return larger
}

function addTriangle(list: NumberList<Uint32Array>, a: number, b: number, c: number) {
  const at = list.extend(3)
  list.values[at] = a
  list.values[at + 1] = b
  list.values[at + 2] = c
}

function createIndex(indices: number[]) {
  return new BufferAttribute(new Uint32Array(indices), 1)
}

function createGeometry({ attributes, index, sphere, range }: { attributes: Record<string, BufferAttribute>; index: BufferAttribute; sphere?: Sphere; range?: [number, number] }) {
  const geometry = new BufferGeometry()
  for (const [name, attribute] of Object.entries(attributes)) geometry.setAttribute(name, attribute)
  geometry.setIndex(index)
  if (range) geometry.setDrawRange(...range)
  if (sphere) geometry.boundingSphere = sphere
  return geometry
}

function createRing({ path, i, point, radius, sides }: { path: Vector3[]; i: number; point: Vector3; radius: number; sides: number }) {
  const along = new Vector3().subVectors(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]).normalize()
  const side = Math.abs(along.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)
  const first = side.cross(along).normalize()
  const second = new Vector3().crossVectors(along, first)
  return Array.from({ length: sides }, (_, k) => {
    const angle = (k / sides) * Math.PI * 2
    return point.clone().addScaledVector(first, Math.cos(angle) * radius).addScaledVector(second, Math.sin(angle) * radius)
  })
}

function measureRow(row: Vector3[]) {
  return row.reduce((length, point, k) => (k > 0 ? length + point.distanceTo(row[k - 1]) : 0), 0)
}
