import type { Node } from 'three/webgpu'
import { float, mix, smoothstep, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { readGroundState } from '../weather/read-ground-state'
import { groundNoise } from './ground-noise'
import type { GroundNoise } from './read-ground-noise'
import type { GroundArrays } from './load-ground-arrays'
import type { ScanTurns } from './find-scan-turns'
import { sampleVaried } from './sample-varied'
import { whereSeen } from './where-seen'

interface RoadScan { detail: Node<'float'>; relief: Node<'vec3'>; rough: Node<'float'>; height: Node<'float'> }

/** Broken and even asphalt side by side, as the map of the place says; sound is the share without cracks, tone the darkness of fresh patches. Call it inside a Fn */
export function createRoadState({ arrays, at, medium, turns, broken, environment, noise = groundNoise }: { turns: ScanTurns; arrays: GroundArrays; at: Node<'vec2'>; medium: Node<'float'>; broken: RoadScan; environment: Environment; noise?: GroundNoise }) {
  const state = readGroundState({ environment, at }).z
  const ragged = noise(at.mul(1.3).add(70), 1.3).mul(0.14).add(medium.mul(0.1))
  // fresh patches have straight edges, so no noise of the ground may move them
  const mended = smoothstep(0.84, 0.92, state.add(noise(at.mul(5), 5).mul(0.03))).toVar()
  const sound = max01(smoothstep(0.12, 0.72, state.add(ragged)), mended).toVar()
  const even = { detail: float(1).toVar(), relief: vec3(0, 1, 0).toVar(), rough: float(0.9).toVar(), height: float(0.5).toVar() }
  whereSeen(sound, () => {
    const scan = sampleVaried({ arrays, name: 'asphalt-sound', turns })
    even.detail.assign(scan.detail.mul(0.7).add(0.3))
    even.relief.assign(scan.relief)
    even.rough.assign(scan.rough)
    even.height.assign(scan.height)
  })
  return {
    road: {
      detail: mix(broken.detail, even.detail, sound).toVar(),
      relief: mix(broken.relief, even.relief, sound).toVar(),
      rough: mix(broken.rough, even.rough, sound).toVar(),
      height: mix(broken.height, even.height, sound).toVar(),
    },
    sound,
    tone: mended.mul(-0.34).add(1),
  }
}

function max01(a: Node<'float'>, b: Node<'float'>) {
  return a.max(b).clamp()
}
