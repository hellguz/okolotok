import { BufferAttribute, BufferGeometry, Color, Sphere, Vector3 } from 'three/webgpu'
import { tramPaints, type PaintName, type TramPaint } from './tram-paints'

/** A place on the outside of a tram and the direction away from it */
export interface Place { position: Vector3; normal: Vector3 }
/** Four corners in any order round the quad, seen from outside where the normals point */
type Corners = [Place, Place, Place, Place]

const edgeA = new Vector3()
const edgeB = new Vector3()
const facing = new Vector3()

/** Collects painted parts of a tram, each fixed to one bone, into one geometry for a SkinnedMesh */
export class TramParts {
  private readonly positions: number[] = []
  private readonly normals: number[] = []
  private readonly colours: number[] = []
  /** Roughness, metallic share, kind of lamp, its strength */
  private readonly finishes: number[] = []
  private readonly bones: number[] = []
  private readonly weights: number[] = []
  private readonly indices: number[] = []
  private readonly colour = new Color()
  private paint: TramPaint = tramPaints.white
  private bone = 0

  get triangles() {
    return this.indices.length / 3
  }

  /** Everything added from now on */
  use({ paint, bone }: { paint?: PaintName; bone?: number }) {
    if (paint) {
      this.paint = tramPaints[paint]
      this.colour.set(this.paint.colour)
    }
    if (bone !== undefined) this.bone = bone
  }

  /** Quad whose corners hang between two bones; the shares belong to the second */
  quadBetween({ corners, first, second, shares }: { corners: Corners; first: number; second: number; shares: number[] }) {
    const { bone } = this
    const start = this.weights.length
    this.bone = first
    this.quad(corners)
    this.bone = bone
    if (this.weights.length === start) return
    shares.forEach((share, i) => {
      this.weights[start + i * 4] = 1 - share
      this.weights[start + i * 4 + 1] = share
      this.bones[start + i * 4 + 1] = second
    })
  }

  /** Smooth quad; turns itself so that its front is where the normals point */
  quad(corners: Corners) {
    const [a, b, c, d] = corners
    facing.crossVectors(edgeA.subVectors(c.position, a.position), edgeB.subVectors(d.position, b.position))
    if (facing.lengthSq() < 1e-12) return
    const start = this.positions.length / 3
    for (const corner of corners) this.vertex(corner)
    const isTurned = facing.dot(a.normal) + facing.dot(c.normal) < 0
    if (isTurned) this.indices.push(start, start + 2, start + 1, start, start + 3, start + 2)
    else this.indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
  }

  /** Flat quad facing the given way */
  flat({ corners, normal }: { corners: [Vector3, Vector3, Vector3, Vector3]; normal: Vector3 }) {
    const [a, b, c, d] = corners.map((position) => ({ position, normal }))
    this.quad([a, b, c, d])
  }

  triangle(places: [Place, Place, Place]) {
    const [a, b, c] = places
    const start = this.positions.length / 3
    for (const place of places) this.vertex(place)
    facing.crossVectors(edgeA.subVectors(b.position, a.position), edgeB.subVectors(c.position, a.position))
    if (facing.dot(a.normal) < 0) this.indices.push(start, start + 2, start + 1)
    else this.indices.push(start, start + 1, start + 2)
  }

  /** Box along the axes, with a soft edge towards the light where bevel is given */
  box({ min, max, bevel = 0 }: { min: [number, number, number]; max: [number, number, number]; bevel?: number }) {
    for (let axis = 0; axis < 3; axis++) for (const side of [-1, 1]) {
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3]
      const level = side < 0 ? min[axis] : max[axis]
      const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => {
        const at = [0, 0, 0]
        at[axis] = level
        at[u] = a ? max[u] - bevel : min[u] + bevel
        at[v] = b ? max[v] - bevel : min[v] + bevel
        return new Vector3(at[0], at[1], at[2])
      })
      const normal = new Vector3().setComponent(axis, side)
      this.flat({ corners: [corners[0], corners[1], corners[2], corners[3]], normal })
      if (bevel > 0) this.addBevels({ axis, side, min, max, bevel })
    }
    if (bevel > 0) this.addBoxCorners({ min, max, bevel })
  }

  /** Round bar through the points; tall is its half height where it is not round */
  tube({ path, radius, tall = radius, sides = 8, hasEnds = false }: { path: Vector3[]; radius: number; tall?: number; sides?: number; hasEnds?: boolean }) {
    const rings = path.map((_, i) => createRing({ path, i, radius, tall, sides }))
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < sides; k++) {
      const next = (k + 1) % sides
      this.quad([rings[i - 1][k], rings[i - 1][next], rings[i][next], rings[i][k]])
    }
    if (!hasEnds) return
    for (const [i, other] of [[0, 1], [path.length - 1, path.length - 2]]) {
      const normal = path[i].clone().sub(path[other]).normalize()
      const centre = { position: path[i], normal }
      for (let k = 0; k < sides; k++) this.triangle([centre, { position: rings[i][k].position, normal }, { position: rings[i][(k + 1) % sides].position, normal }])
    }
  }

  build() {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3))
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3))
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.colours), 3))
    geometry.setAttribute('finish', new BufferAttribute(new Float32Array(this.finishes), 4))
    // as wide as the graphics chip wants them, see crowd/load-bodies.ts
    geometry.setAttribute('skinIndex', new BufferAttribute(new Uint32Array(this.bones), 4))
    geometry.setAttribute('skinWeight', new BufferAttribute(new Float32Array(this.weights), 4))
    geometry.setIndex(new BufferAttribute(new Uint32Array(this.indices), 1))
    geometry.boundingSphere = new Sphere(new Vector3(0, 2, 0), 20)
    return geometry
  }

  private vertex({ position, normal }: Place) {
    const { paint: { rough, metal = 0, lamp = 0, strength = 0, isSheltered = false }, colour, bone } = this
    this.positions.push(position.x, position.y, position.z)
    this.normals.push(normal.x, normal.y, normal.z)
    this.colours.push(colour.r, colour.g, colour.b)
    this.finishes.push(rough, metal, lamp, isSheltered ? 1 : strength)
    this.bones.push(bone, 0, 0, 0)
    this.weights.push(1, 0, 0, 0)
  }

  /** The eight small triangles where three slanted strips meet */
  private addBoxCorners({ min, max, bevel }: { min: number[]; max: number[]; bevel: number }) {
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
      const sides = [x, y, z]
      const normal = new Vector3(x, y, z).normalize()
      const [a, b, c] = [0, 1, 2].map((axis) => {
        const [px, py, pz] = sides.map((side, i) => (side < 0 ? min[i] : max[i]) - (i === axis ? 0 : side * bevel))
        return { position: new Vector3(px, py, pz), normal }
      })
      this.triangle([a, b, c])
    }
  }

  /** The four slanted strips along one face, each edge of the box once */
  private addBevels({ axis, side, min, max, bevel }: { axis: number; side: number; min: number[]; max: number[]; bevel: number }) {
    const other = (axis + 1) % 3
    const along = (axis + 2) % 3
    for (const otherSide of [-1, 1]) {
      const normal = new Vector3().setComponent(axis, side).setComponent(other, otherSide).normalize()
      const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([onOther, end]) => {
        const at = new Vector3()
        at.setComponent(axis, (side < 0 ? min[axis] : max[axis]) - (onOther ? side * bevel : 0))
        at.setComponent(other, (otherSide < 0 ? min[other] : max[other]) - (onOther ? 0 : otherSide * bevel))
        at.setComponent(along, end ? max[along] - bevel : min[along] + bevel)
        return at
      })
      this.flat({ corners: [corners[0], corners[1], corners[2], corners[3]], normal })
    }
  }
}

function createRing({ path, i, radius, tall, sides }: { path: Vector3[]; i: number; radius: number; tall: number; sides: number }): Place[] {
  const along = new Vector3().subVectors(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]).normalize()
  const first = (Math.abs(along.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).cross(along).normalize()
  const second = new Vector3().crossVectors(along, first)
  return Array.from({ length: sides }, (_, k) => {
    const angle = (k / sides) * Math.PI * 2
    const [across, up] = [Math.cos(angle), Math.sin(angle)]
    return {
      position: path[i].clone().addScaledVector(first, across * radius).addScaledVector(second, up * tall),
      normal: first.clone().multiplyScalar(across * tall).addScaledVector(second, up * radius).normalize(),
    }
  })
}
