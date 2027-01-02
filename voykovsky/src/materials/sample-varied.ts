import { float, sin, vec2, vec3 } from 'three/tsl'
import type { ScanTurns } from './find-scan-turns'
import type { GroundArrays } from './load-ground-arrays'
import { sampleGroundLayer } from './sample-ground-layer'
import { whereSeen } from './where-seen'

/** One scan in two directions that take turns, and at another place in every region, so that nothing in it comes back */
export function sampleVaried({ arrays, name, turns: { share: odd, regions } }: { arrays: GroundArrays; name: 'grass' | 'soil' | 'asphalt' | 'asphalt-sound'; turns: ScanTurns }) {
  const [detail, relief, rough, height] = [float(0).toVar(), vec3(0).toVar(), float(0).toVar(), float(0).toVar()]
  for (const { turn, share, region } of [{ turn: 0, share: odd.oneMinus(), region: regions.x }, { turn: 2.1, share: odd, region: regions.y }]) {
    whereSeen(share, () => {
      const scan = sampleGroundLayer({ arrays, name, turn, moved: sin(vec2(3, 7).mul(region)) })
      detail.addAssign(scan.detail.mul(share))
      relief.addAssign(scan.relief.mul(share))
      rough.addAssign(scan.rough.mul(share))
      height.addAssign(scan.height.mul(share))
    })
  }
  return { detail, relief, rough, height }
}
