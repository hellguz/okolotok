import { Color, Vector3 } from 'three/webgpu'
import type { Entrance, Layers } from '../facade-job'
import { findLayer } from '../town/find-layer'
import type { Traces } from '../traces'
import type { Point2 } from '../area'
import { addLandmarkPiece } from './add-landmark-piece'
import type { Landmark } from './landmark'
import { LandmarkFace } from './landmark-face'
import type { LandmarkJob } from './landmark-job'

/** Building of its own shape, put together from the pieces listed in area.json */
export function addLandmark({ landmark, layers, signs, entrances, traces }: { landmark: Landmark; layers: Layers; signs: Map<string, number[]>; entrances: Entrance[]; traces: Traces }) {
  const finishes = new Map(Object.entries(landmark.finishes).map(([name, { skin, colour }]) => [name, { builder: layers[findLayer({ layers, skin })], colour: new Color(colour) }]))
  for (const { line: [from, to], pieces } of landmark.fronts) {
    const face = new LandmarkFace({ from: toWorld({ landmark, spot: from }), to: toWorld({ landmark, spot: to }), base: landmark.base })
    const job: LandmarkJob = { landmark, layers, face, finishes, signs, entrances, traces }
    for (const piece of pieces) addLandmarkPiece({ job, piece })
  }
}

function toWorld({ landmark: { origin, right, out }, spot: [u, d] }: { landmark: Landmark; spot: Point2 }) {
  return new Vector3(origin[0] + right[0] * u + out[0] * d, 0, origin[1] + right[1] * u + out[1] * d)
}
