import type { GroundShape } from './shape-ground-snow'

/** Weights below this are outside a triangle; a little more, so that no place between two is missed */
const slack = -0.001

/** What the drawn snow is like at a place: metres in height, the way straight up from it and its soil values, see shape-ground-snow.ts */
export interface SurfacePoint { height: number; normal: number[]; soil: number[] }

/** The snow around a place as it is drawn, in triangles that are coarser than the field they came from */
export class SnowSurface {
  private shape: GroundShape
  private triangles: number[][] = []

  constructor({ shape, x, z, reach }: { shape: GroundShape; x: number; z: number; reach: number }) {
    this.shape = shape
    for (let i = 0; i < shape.indices.length; i += 3) {
      const corners = shape.indices.slice(i, i + 3)
      const [across, along] = [corners.map((corner) => this.findX(corner) - x), corners.map((corner) => this.findZ(corner) - z)]
      if (Math.min(...across) < reach && Math.max(...across) > -reach && Math.min(...along) < reach && Math.max(...along) > -reach) this.triangles.push(corners)
    }
  }

  /** Nothing where no snow is drawn */
  read({ x, z }: { x: number; z: number }): SurfacePoint | undefined {
    const { positions, ways, normals, soil } = this.shape
    for (const corners of this.triangles) {
      const weights = this.weigh({ corners, x, z })
      if (Math.min(...weights) < slack) continue
      const height = corners.reduce((sum, corner, i) => sum + (positions[corner * 3 + 1] + ways[corner * 3 + 2]) * weights[i], 0)
      return { height, normal: blend({ values: normals, corners, weights }), soil: blend({ values: soil, corners, weights }) }
    }
    return undefined
  }

  /** Share of each corner in a place; one is below 0 if it lies outside */
  private weigh({ corners: [a, b, c], x, z }: { corners: number[]; x: number; z: number }) {
    const [ax, az, bx, bz, cx, cz] = [this.findX(a) - x, this.findZ(a) - z, this.findX(b) - x, this.findZ(b) - z, this.findX(c) - x, this.findZ(c) - z]
    const [forA, forB, forC] = [bx * cz - bz * cx, cx * az - cz * ax, ax * bz - az * bx]
    const all = forA + forB + forC
    return Math.abs(all) < 1e-9 ? [-1, -1, -1] : [forA / all, forB / all, forC / all]
  }

  private findX(corner: number) {
    return this.shape.positions[corner * 3] + this.shape.ways[corner * 3]
  }

  private findZ(corner: number) {
    return this.shape.positions[corner * 3 + 2] + this.shape.ways[corner * 3 + 1]
  }
}

function blend({ values, corners, weights }: { values: number[]; corners: number[]; weights: number[] }) {
  return [0, 1, 2].map((axis) => corners.reduce((sum, corner, i) => sum + values[corner * 3 + axis] * weights[i], 0))
}
