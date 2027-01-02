import type { Node } from 'three/webgpu'
import { max, mix, smoothstep } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { readWaterMap } from './read-water-map'
import { floodRange, puddleRange } from './water-size'

/** Metres by which the water of the fullest puddles rises above that of the smallest */
const rise = 0.024
/** Share of the full streams that still trickles along kerbs when a heavy rain is just over */
const trickle = 0.35
/** Metres that ground behind a kerb lies above the road (behind_kerb in scripts/bake-water.py) */
const behindKerb = 0.1
/** Metres of water that runs along kerbs in a downpour */
const running = 0.011

/** Metres of water above the road or, where isRoad is 0, above the ground behind a kerb, below 0 where it is dry; streaming is 0-1 where it runs; high is how many metres the ground lies above the puddles at their fullest, below 0 in hollows. Level surfaces come out level, because the map holds heights and not shapes */
export function findWater({ environment, at, isRoad }: { environment: Environment; at: Node<'vec2'>; isRoad: Node<'float'> }) {
  const { puddles, flood, rain } = environment.uniforms
  const map = readWaterMap({ environment, at }).toVar()
  const hollow = toRange(map.x, puddleRange).toVar()
  const puddle = hollow.add(0.001).sub(puddles.oneMinus().mul(rise)).sub(smoothstep(0.1, 0, puddles).mul(0.1))
  // a flood begins below every ground and grows into its height
  const flooded = toRange(map.y, floodRange).add(flood).sub(smoothstep(0.02, 0, flood).mul(0.2))
  const streaming = map.z.mul(rain.mul(1.3).add(flood.mul(6)).max(smoothstep(0.3, 0.75, puddles).mul(trickle)).clamp()).toVar()
  const stream = streaming.mul(running).sub(0.002)
  // straight, as the levels on both sides of the end of that strip are blended
  const kerb = map.w.mul(isRoad.oneMinus()).mul(behindKerb)
  return { depth: max(max(puddle, flooded), stream).sub(kerb).toVar(), streaming, high: hollow.negate() }
}

function toRange(value: Node<'float'>, { from, to }: { from: number; to: number }) {
  return mix(from, to, value)
}
