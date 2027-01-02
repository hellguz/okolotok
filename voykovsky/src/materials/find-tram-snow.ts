import type { Node } from 'three/webgpu'
import { mix, smoothstep } from 'three/tsl'
import type { Environment } from '../environment/environment'

/** Metres from the middle of the track over which the packed snow of the strip ends; raised snow begins there (weather/sweep-tracks.ts) */
const edge = { from: 1.36, to: 1.56, ragged: 0.24 }
/** Metres from the middle of the track to the middle of a rail, and beside that up to where the ground is wet and bare, fully and at all */
const rail = { aside: 0.772, bare: 0.1, wet: 0.19, ragged: 0.09 }
/** Metres of packed snow that trams leave, how much that varies, and what heavy snowfall lays on top between two trams */
const packed = { least: 0.013, uneven: 0.018, fresh: 0.03 }

/** Snow where trams run all day: the share of the swept strip, metres of packed snow at most, and how bare and wet the ground is along the rails */
export function findTramSnow({ besideTracks, broad, fine, environment }: { besideTracks: Node<'vec3'>; broad: Node<'vec4'>; fine: Node<'vec4'>; environment: Environment }) {
  const { snowfall } = environment.uniforms
  const uneven = broad.a.sub(0.5).toVar()
  const strip = smoothstep(edge.to, edge.from, besideTracks.z.add(uneven.mul(edge.ragged))).toVar()
  const most = broad.r.mul(packed.uneven).add(packed.least).add(snowfall.mul(packed.fresh))
  const toRails = besideTracks.xy.sub(rail.aside).abs().toVar()
  const beside = toRails.x.min(toRails.y).add(fine.r.sub(0.5).mul(rail.ragged))
  const bare = smoothstep(rail.wet, rail.bare, beside).mul(strip).mul(mix(1, 0.75, snowfall)).toVar()
  return { strip, most, bare }
}
