import type { Node } from 'three/webgpu'
import { mix, smoothstep } from 'three/tsl'
import type { Environment } from '../environment/environment'

/** Metres of snow above which a road gets no whiter: more is ploughed away */
const ploughed = 0.24
/** Share of the asphalt in the tracks of a street that a grey film of slush hides while snow falls */
const film = 0.4
/** Where a road is worn clear: share of its snow that no longer counts, how much sooner it is bare, and how wide the ragged edge of the snow is there and in fresh snow */
const worn = { gone: 0.9, sooner: 0.06, edge: 0.5, freshEdge: 0.22 }

/** How much of a road wheels have laid bare, and where the snow is soaked and grey around that; fresh snow blows back into the tracks. Depth is that of the snow at this place, before wheels came; clear is from find-road-clear.ts */
export function findRoadCover({ wear, depth, busy, clear, byKerb, fine, broad, environment }: { wear: Node<'float'>; depth: Node<'float'>; busy: Node<'float'>; clear: Node<'float'>; byKerb: Node<'float'>; fine: Node<'vec4'>; broad: Node<'vec4'>; environment: Environment }) {
  const { snowfall } = environment.uniforms
  const chance = fine.a.sub(0.5).mul(0.3).add(broad.a.sub(0.5).mul(0.5))
  const blown = snowfall.mul(snowfall).mul(broad.r.add(fine.r).mul(0.45))
  const holds = depth.min(ploughed).mul(2).mul(clear.mul(-worn.gone).add(1)).add(0.44).sub(clear.mul(worn.sooner)).add(chance).add(blown).add(byKerb.mul(0.5)).sub(smoothstep(1.3, 1.8, busy).mul(0.28)).toVar()
  const hidden = snowfall.mul(film).mul(smoothstep(0.35, 0.8, busy)).mul(fine.r.add(broad.a).min(1))
  return { bare: smoothstep(holds, holds.add(mix(worn.freshEdge, worn.edge, clear)), wear).mul(hidden.oneMinus()).toVar(), slushy: smoothstep(holds.sub(0.62), holds.add(0.05), wear).toVar() }
}
