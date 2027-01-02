import type { Texture } from 'three/webgpu'
import { float, max, positionWorld, smoothstep, texture, vec2 } from 'three/tsl'
import type { GroundArrays, GroundLayer } from './load-ground-arrays'
import { placeGroundScan } from './place-ground-scan'
import type { SurfaceScan } from './surface-scans'

/** Which scan lies where on the ground, simpler than in createGroundMaterial: without the soft transitions, the boulevard and the second direction of each scan */
export function findGroundScans({ arrays, surfaces, kinds, halfX, halfZ, streetTurn }: { arrays: GroundArrays; surfaces: Texture; kinds: Texture; halfX: number; halfZ: number; streetTurn: number }): SurfaceScan[] {
  const p = positionWorld.xz
  const place = p.add(vec2(halfX, halfZ)).div(vec2(halfX * 2, halfZ * 2))
  const isMapped = smoothstep(1, 0, max(p.x.abs().sub(halfX), p.y.abs().sub(halfZ)))
  const [mask, kind] = [texture(surfaces, place).mul(isMapped), texture(kinds, place).mul(isMapped)]
  const isTram = smoothstep(0.4, 0.6, kind.b)
  const asphalt = max(smoothstep(0.42, 0.58, mask.r), isTram)
  const paving = smoothstep(0.42, 0.58, mask.g).mul(asphalt.oneMinus())
  const pavers = smoothstep(0.6, 0.66, kind.g)
  const open = asphalt.add(paving).oneMinus().clamp()
  const soil = smoothstep(0.35, 0.65, mask.b)
  const layers: { name: GroundLayer; turn?: number; share: ReturnType<typeof float> }[] = [
    { name: 'asphalt', share: float(asphalt) },
    { name: 'paving', turn: streetTurn, share: float(paving.mul(pavers.oneMinus())) },
    { name: 'pavers', turn: streetTurn, share: float(paving.mul(pavers)) },
    { name: 'soil', share: float(open.mul(soil)) },
    { name: 'grass', share: float(open.mul(soil.oneMinus())) },
  ]
  return layers.map(({ name, turn, share }) => ({ map: arrays.colour, st: placeGroundScan({ name, turn }), share }))
}
