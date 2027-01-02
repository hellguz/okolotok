import { Color, Vector3 } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import type { FlagDetail } from './wall-detail'

const pole = new Color('#7a5a40')
const steps = 8

/** Small flag with horizontal stripes hanging from a slanted stick */
export function addFlag({ job: { face, layers: { metal } }, item: { path, colours, size: [length, height] } }: { job: FacadeJob; item: FlagDetail }) {
  const [foot, tip] = path.map(([u, y, d]) => face.point(u, y, d))
  metal.tube({ path: [foot, tip], radii: [0.012, 0.01], sides: 4, colour: pole })
  const down = foot.clone().sub(tip).normalize()
  colours.forEach((colour, i) => {
    const points = [i, i + 1].map((row) => Array.from({ length: steps + 1 }, (_, k) => {
      const t = k / steps
      const start = tip.clone().addScaledVector(down, (row / colours.length) * height)
      // without wind the cloth falls and folds
      return start.addScaledVector(face.right, t * length * 0.45 + Math.sin(t * 9) * 0.02).addScaledVector(face.out, Math.sin(t * 7) * 0.04).add(new Vector3(0, -t * length * 0.85, 0))
    }))
    metal.grid({ points, colour: new Color(colour) })
  })
}
