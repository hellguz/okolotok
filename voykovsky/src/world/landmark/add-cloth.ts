import { Color, Vector3 } from 'three/webgpu'
import type { FlagPiece } from './landmark'
import type { LandmarkJob } from './landmark-job'

const steps = 14
const pole = new Color('#b9b6ac')

/** Flag that hangs without wind from a slanted pole, its stripes side by side */
export function addCloth({ job: { face, layers: { metal } }, piece: { foot, tip, width, length, colours } }: { job: LandmarkJob; piece: FlagPiece }) {
  const [low, high] = [foot, tip].map(([u, y, d]) => face.point(u, y, d))
  metal.tube({ path: [low, high], radii: [0.028, 0.02], sides: 6, colour: pole })
  const down = low.clone().sub(high).normalize()
  colours.forEach((colour, i) => {
    const rows = [i, i + 1].map((row) => Array.from({ length: steps + 1 }, (_, k) => {
      const share = k / steps
      const across = (row / colours.length) * width
      // the lower the cloth hangs, the narrower its folds draw it together
      return high.clone().addScaledVector(down, across * (1 - share * 0.55)).addScaledVector(face.right, Math.sin(across * 11 + share * 2) * 0.05 * (0.4 + share)).add(new Vector3(0, -share * length, 0))
    }))
    metal.grid({ points: rows, colour: new Color(colour) })
    metal.grid({ points: rows.toReversed(), colour: new Color(colour) })
  })
}
