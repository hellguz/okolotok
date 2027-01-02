import { Color, Vector3 } from 'three/webgpu'
import { createRandom } from '../geometry/create-random'
import { Face } from '../geometry/face'
import type { MeshBuilder } from '../geometry/mesh-builder'
import type { Point2 } from './area'

const joint = new Color('#5a6a74')
const panelWidth = 3

interface Walls { builder: MeshBuilder; points: Point2[]; low: number; ground: number; high: number; rows: number; glass: string[] }

/** Curtain walls of a distant office block: tall glass panels of a few blues, one row per level */
export function addGlassWalls({ builder, points, low, ground, high, rows, glass }: Walls) {
  const random = createRandom(Math.round(Math.abs(points[0][0]) * 10))
  const colours = glass.map((colour) => new Color(colour))
  const row = (high - ground - 1) / rows
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length]
    const face = new Face({ from: new Vector3(b[0], 0, b[1]), to: new Vector3(a[0], 0, a[1]) })
    const count = Math.max(Math.round(face.length / panelWidth), 1)
    const width = face.length / count
    face.panel({ builder, rect: [0, face.length, low, high], uv: [0, 0, 1, 1], colour: joint })
    for (let level = 0; level < rows; level++) {
      for (let k = 0; k < count; k++) {
        // the first colour is the usual one
        const colour = random() < 0.45 ? colours[0] : colours[Math.floor(random() * colours.length)]
        face.panel({ builder, rect: [k * width + 0.12, (k + 1) * width - 0.12, ground + level * row + 0.45, ground + (level + 1) * row], d: 0.12, uv: [0, 0, 1, 1], colour })
      }
    }
  })
}
