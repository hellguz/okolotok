import { BufferAttribute, BufferGeometry, Vector3, type Color } from 'three/webgpu'

const side = new Vector3()
const up = new Vector3()

/** Printed quads and triangles that are painted in the order they were added */
export class FlatBuilder {
  private readonly positions: number[] = []
  private readonly normals: number[] = []
  private readonly uvs: number[] = []
  private readonly colours: number[] = []
  private readonly glows: number[] = []
  private readonly faces: number[] = []

  /** Counter-clockwise quad; uv holds u0, v0, u1, v1; top is the colour of the upper edge of a shade */
  quad({ corners: [a, b, c, d], uv: [u0, v0, u1, v1], colour, top = colour, glow }: { corners: [Vector3, Vector3, Vector3, Vector3]; uv: number[]; colour: Color; top?: Color; glow: number }) {
    side.subVectors(b, a).cross(up.subVectors(d, a)).normalize()
    const first = this.glows.length
    this.vertex({ at: a, u: u0, v: v0, colour, glow })
    this.vertex({ at: b, u: u1, v: v0, colour, glow })
    this.vertex({ at: c, u: u1, v: v1, colour: top, glow })
    this.vertex({ at: d, u: u0, v: v1, colour: top, glow })
    this.faces.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }

  triangle({ corners, uv, colour, glow }: { corners: [Vector3, Vector3, Vector3]; uv: number[]; colour: Color; glow: number }) {
    this.patch({ points: corners, faces: [[0, 1, 2]], uv, colour, glow })
  }

  /** Plain shape in one plane whose triangles share their points */
  patch({ points, faces, uv: [u, v], colour, glow }: { points: Vector3[]; faces: number[][]; uv: number[]; colour: Color; glow: number }) {
    if (!faces.length) return
    const [[a, b, c]] = faces
    side.subVectors(points[b], points[a]).cross(up.subVectors(points[c], points[a])).normalize()
    const first = this.glows.length
    for (const at of points) this.vertex({ at, u, v, colour, glow })
    for (const face of faces) for (const corner of face) this.faces.push(first + corner)
  }

  build() {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3))
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3))
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(this.uvs), 2))
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.colours), 3))
    geometry.setAttribute('glow', new BufferAttribute(new Float32Array(this.glows), 1))
    geometry.setIndex(this.faces)
    return geometry
  }

  private vertex({ at, u, v, colour, glow }: { at: Vector3; u: number; v: number; colour: Color; glow: number }) {
    this.positions.push(at.x, at.y, at.z)
    this.normals.push(side.x, side.y, side.z)
    this.uvs.push(u, v)
    this.colours.push(colour.r, colour.g, colour.b)
    this.glows.push(glow)
  }
}
