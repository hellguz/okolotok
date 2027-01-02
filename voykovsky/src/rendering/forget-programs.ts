import type { MRTNode, Object3D, WebGPURenderer } from 'three/webgpu'
import type { Steps } from '../weather/steps'
import { workInTurns } from '../work-in-turns'

/** What three.js keeps for one mesh drawn in one way */
interface RenderObject { object: Object3D; context: { mrt: MRTNode | null }; dispose: () => void }

/** Everything that was ever drawn with these outputs, so that the same can be prepared for others and nothing more */
export function listDrawn({ renderer, outputs }: { renderer: WebGPURenderer; outputs: MRTNode }) {
  return new Set([...findAll(renderer)].filter(({ context }) => context.mrt === outputs).map(({ object }) => object))
}

/** Lets go of the programs, bindings and pipelines of everything that was drawn with these outputs, which no picture uses any more; three.js keeps them until the mesh itself goes. A few milliseconds per frame, as there are thousands */
export async function forgetPrograms({ renderer, outputs }: { renderer: WebGPURenderer; outputs: MRTNode }) {
  const contexts: Record<string, { mrt: MRTNode | null }> = Reflect.get(Reflect.get(renderer, '_renderContexts'), '_renderContexts')
  for (const [key, context] of Object.entries(contexts)) if (context.mrt === outputs) Reflect.deleteProperty(contexts, key)
  await workInTurns(forget({ drawn: findAll(renderer), outputs }))
}

function* forget({ drawn, outputs }: { drawn: Set<RenderObject>; outputs: MRTNode }): Steps<void> {
  for (const one of [...drawn]) {
    // a mesh that has gone meanwhile took its own along
    if (one.context.mrt !== outputs || !drawn.has(one)) continue
    one.dispose()
    yield
  }
}

function findAll(renderer: WebGPURenderer): Set<RenderObject> {
  return Reflect.get(Reflect.get(renderer, '_objects'), '_renderObjects')
}
