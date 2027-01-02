import type { WebGPURenderer } from 'three/webgpu'
import { RangedMesh } from '../culling/ranged-mesh'

/** What three.js hands to its drawing function: the object and the part of its index to draw */
interface Drawn { object: object; drawRange: { start: number; count: number } }
interface Backend { draw(drawn: Drawn, info: unknown): void }

/** Has three.js draw every part of a RangedMesh. Pipeline, values and lists are set by the first part and are the same for the others, so each of those costs one draw command and nothing else. Call once, before rendering/quiet-refresh.ts takes the same function */
export function drawRanges(renderer: WebGPURenderer) {
  const backend = readBackend(renderer)
  if (typeof backend?.draw !== 'function') throw new Error('This three.js draws differently, see rendering/draw-ranges.ts')
  const draw = backend.draw.bind(backend)
  backend.draw = (drawn, info) => {
    const { object, drawRange } = drawn
    if (!(object instanceof RangedMesh)) return draw(drawn, info)
    const { ranges, used } = object
    for (let i = 0; i < used; i++) {
      drawRange.start = ranges[i * 2]
      drawRange.count = ranges[i * 2 + 1]
      draw(drawn, info)
    }
  }
}

/** A part of the renderer that its types show without this function */
function readBackend(renderer: object): Backend {
  return Reflect.get(renderer, 'backend')
}
