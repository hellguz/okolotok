import type { DataTexture, Node, Texture } from 'three/webgpu'
import { float, int, smoothstep, step, texture, vec2 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import type { Area } from '../world/area'
import { readHeight } from '../world/read-height'
import { findCrushing } from './find-road-litter'
import { driftWidth, findLitterDensity } from './find-litter-density'
import { findLawnEdge } from './find-lawn-edge'
import { readLitter } from './read-litter'

/** What leaves need to know about the ground they lie on */
export interface LeafGround { environment: Environment; area: Area; surfaces: Texture; kinds: Texture; heights: DataTexture }

/** How thick leaves lie at a place, which ones, and how high the ground is there; the same as add-leaves.ts paints */
export function findLeafPlace({ environment, area, surfaces, kinds, heights, place }: LeafGround & { place: Node<'vec2'> }) {
  const map = readLitter({ environment, place })
  const at = place.div(vec2(area.halfX, area.halfZ)).mul(0.5).add(0.5)
  const mask = texture(surfaces, at).level(float(0)).toVar()
  const kind = texture(kinds, at).level(float(0)).toVar()
  const byKerb = smoothstep(0.97, 0.6, texture(surfaces, at).level(float(2)).r)
  const drift = texture(environment.cover.tile, place.div(driftWidth)).depth(int(0)).level(float(0)).r
  const [asphalt, paving] = [smoothstep(0.42, 0.58, mask.r).toVar(), smoothstep(0.42, 0.58, mask.g).toVar()]
  const busy = kind.r.mul(2)
  const { litter, litterDecay, snowCover } = environment.uniforms
  const density = findLitterDensity({ ...map, drift, asphalt, paving, byKerb, byLawn: findLawnEdge({ surfaces, at }), busy, litter, decay: litterDecay, traffic: { wear: kind.g, snow: snowCover } })
  return { ...map, hard: asphalt.max(paving), crushed: findCrushing({ asphalt, busy, byKerb, wear: kind.g }), density: density.mul(step(kind.b, 0.5)).mul(step(0, map.distance)).toVar(), ground: readHeight({ map: heights, area, place }).toVar() }
}
