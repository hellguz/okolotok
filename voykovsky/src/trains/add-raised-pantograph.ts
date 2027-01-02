import { Vector3 } from 'three/webgpu'
import type { TramParts } from '../trams/tram-parts'

/** Single-arm pantograph on four insulators; way 1 has its knee towards the front. Heights count from the rails */
export function addRaisedPantograph({ parts, x, roof, top, way = 1 }: { parts: TramParts; x: number; roof: number; top: number; way?: number }) {
  const base = roof + 0.34
  parts.use({ paint: 'insulator' })
  for (const u of [-0.55, 0.55]) for (const z of [-0.5, 0.5]) for (let k = 0; k < 4; k++) {
    parts.tube({ path: [new Vector3(x + u, roof + 0.03 + k * 0.07, z), new Vector3(x + u, roof + 0.07 + k * 0.07, z)], radius: 0.075, sides: 10, hasEnds: true })
  }
  parts.use({ paint: 'red' })
  for (const z of [-0.5, 0.5]) parts.box({ min: [x - 0.7, base - 0.03, z - 0.035], max: [x + 0.7, base + 0.04, z + 0.035] })
  for (const u of [-0.6, 0.1, 0.6]) parts.box({ min: [x + u - 0.035, base - 0.03, -0.5], max: [x + u + 0.035, base + 0.04, 0.5] })
  const foot = new Vector3(x - way * 0.45, base + 0.08, 0)
  const knee = new Vector3(x + way * 0.95, base + (top - base) * 0.46, 0)
  const head = new Vector3(x - way * 0.25, top - 0.12, 0)
  parts.tube({ path: [foot, knee], radius: 0.055, sides: 10, hasEnds: true })
  parts.tube({ path: [foot.clone().add(new Vector3(way * 0.42, -0.02, 0.1)), knee.clone().add(new Vector3(way * 0.16, 0.06, 0.05))], radius: 0.02, sides: 6 })
  for (const z of [-1, 1]) parts.tube({ path: [knee.clone().add(new Vector3(0, 0, z * 0.07)), head.clone().add(new Vector3(0, 0, z * 0.33))], radius: 0.024, sides: 8 })
  parts.tube({ path: [head.clone().setZ(-0.4), head.clone().setZ(0.4)], radius: 0.022, sides: 8 })
  parts.tube({ path: [knee.clone().setZ(-0.12), knee.clone().setZ(0.12)], radius: 0.05, sides: 8, hasEnds: true })
  // two strips of carbon with horns that bend down at both ends
  const bow = [[-0.97, -0.24], [-0.88, -0.1], [-0.72, -0.02], [-0.6, 0], [0.6, 0], [0.72, -0.02], [0.88, -0.1], [0.97, -0.24]]
  for (const u of [-0.19, 0.19]) {
    parts.use({ paint: 'steel' })
    parts.tube({ path: bow.map(([z, y]) => new Vector3(head.x + u, top - 0.045 + y, z)), radius: 0.018, sides: 6 })
    parts.tube({ path: [new Vector3(head.x, head.y, 0.36), new Vector3(head.x + u, top - 0.05, 0.36)], radius: 0.014, sides: 5 })
    parts.tube({ path: [new Vector3(head.x, head.y, -0.36), new Vector3(head.x + u, top - 0.05, -0.36)], radius: 0.014, sides: 5 })
    parts.use({ paint: 'carbon' })
    parts.box({ min: [head.x + u - 0.022, top - 0.03, -0.58], max: [head.x + u + 0.022, top, 0.58] })
  }
}
