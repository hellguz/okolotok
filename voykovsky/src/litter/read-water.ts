import type { Node } from 'three/webgpu'
import { cos, float, sin, smoothstep, vec2 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { findWater } from '../weather/find-water'
import { readWaterFlow } from '../weather/read-water-map'

/** Metres per second that things float along a kerb and in a flood on its way to the drains, and that wind pushes them, per metre per second of wind */
const water = { runs: 0.4, drains: 0.12, pushed: 0.02 }

/** Metres of water that stand at a place, and which way things float on it in metres per second east and south; from the same baked map as add-water.ts */
export function readWater({ environment, place }: { environment: Environment; place: Node<'vec2'> }) {
  const { flood, ice, wind, windDirection } = environment.uniforms
  const { depth: level, streaming } = findWater({ environment, at: place, isRoad: float(0) })
  const depth = level.max(0).toVar()
  const speed = streaming.mul(water.runs).add(smoothstep(0, 0.05, flood).mul(water.drains))
  const breeze = vec2(cos(windDirection), sin(windDirection)).mul(wind).mul(water.pushed)
  const flow = readWaterFlow({ environment, at: place }).xy.mul(speed).add(breeze).mul(ice.oneMinus()).toVar()
  return { depth, flow }
}
