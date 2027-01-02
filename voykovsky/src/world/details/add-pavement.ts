import { Color, Vector3 } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import type { PavementDetail } from './wall-detail'

const kerbWidth = 0.14
/** How far the kerb stone reaches down, below the road */
const kerbDepth = 0.45

/** Asphalt strip that falls from the wall to its kerb; scripts/fine_ground.py bends the ground to both */
export function addPavement({ job: { face, layers }, item: { path, outline, colour, kerb, layer = 'roof' } }: { job: FacadeJob; item: PavementDetail }) {
  if (path.length !== outline.length) throw new Error('Every spot on a kerb needs one beside the wall')
  const [paint, stone] = [new Color(colour), new Color(kerb)]
  const kerbs = path.map(([u, y, d]) => face.point(u, y, d))
  const walls = outline.map(([u, y, d]) => face.point(u, y, d))
  const inner = kerbs.map((spot, i) => spot.clone().lerp(walls[i], kerbWidth / Math.max(spot.distanceTo(walls[i]), kerbWidth)))
  const down = new Vector3(0, -kerbDepth, 0)
  layers[layer].grid({ points: [inner, walls], colour: paint })
  layers.plaster.grid({ points: [kerbs, inner], colour: stone })
  layers.plaster.grid({ points: [kerbs.map((spot) => spot.clone().add(down)), kerbs], colour: stone })
}
