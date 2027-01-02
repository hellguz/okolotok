import { Vector3 } from 'three/webgpu'
import type { TramParts } from '../trams/tram-parts'

const height = 1.06

/** Automatic coupler with its claw, the brake hose and its tap; end is 1 at the front. Reaches to the middle between two cars */
export function addCoupler({ parts, end, reach }: { parts: TramParts; end: number; reach: number }) {
  const x = (from: number, to: number) => [end * (reach - from), end * (reach - to)].sort((a, b) => a - b)
  const [bar, claw, tooth, small] = [x(1, 0.32), x(0.36, 0.08), x(0.1, -0.12), x(0.1, -0.06)]
  parts.use({ paint: 'iron' })
  parts.box({ min: [bar[0], height - 0.09, -0.08], max: [bar[1], height + 0.09, 0.08], bevel: 0.02 })
  parts.box({ min: [claw[0], height - 0.16, -0.2], max: [claw[1], height + 0.16, 0.2], bevel: 0.05 })
  const sides = [end * 0.02, end * 0.23].sort((a, b) => a - b)
  parts.box({ min: [tooth[0], height - 0.15, sides[0]], max: [tooth[1], height + 0.15, sides[1]], bevel: 0.04 })
  parts.box({ min: [small[0], height - 0.13, -sides[1]], max: [small[1], height + 0.13, -sides[0] - 0.06], bevel: 0.03 })
  parts.use({ paint: 'rubber' })
  const hose = [[0.62, 0.92, 0.42], [0.45, 0.72, 0.4], [0.25, 0.55, 0.3], [0.05, 0.52, 0.12], [-0.02, 0.55, 0.02]]
  parts.tube({ path: hose.map(([back, y, z]) => new Vector3(end * (reach - back), y, end * z)), radius: 0.028, sides: 6 })
}
