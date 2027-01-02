import type { Node } from 'three/webgpu'
import { vec2, vec3, vec4 } from 'three/tsl'
import type TAAUNode from 'three/addons/tsl/display/TAAUNode.js'
import { config } from '../config'
import { mipBias } from '../materials/mip-bias'
import { followThin } from './follow-thin'
import { lightFade } from './light-fade'
import { sampleSharp } from './sample-sharp'

/** Weight of the new frame for a point that stands still, and what is added when it lands between two pixels of the last frame */
const weights = { still: 0.025, between: 0.12 }

/** Keeps leaves, bars and wires sharp while walking: three.js 0.188 reads the collected picture with a plain linear filter, which softens it a little more with every frame in which it moves */
export function sharpenHistory({ upscaler, motion }: { upscaler: TAAUNode; motion: Node<'vec4'> }) {
  const history = Reflect.get(upscaler, '_historyTextureNode')
  const size = vec2(history.size())
  const sampleLinear = history.sample.bind(history)
  history.sample = (at: Node<'vec2'>) => sampleSharp({ sample: sampleLinear, at, size }).mul(vec4(vec3(lightFade.gain), 1))

  // with fewer drawn pixels each of them counts for several shown ones, and a heavy weight would show their grid as dots
  const between = mipBias.mul(2).exp2().mul(weights.between)
  if (config.thinLines.isFollowed) followThin({ upscaler, sharpen: sampleSharp })
  const reprojection = Reflect.get(upscaler, '_reprojection')
  const getHistoryUV = reprojection.getHistoryUV.bind(reprojection)
  reprojection.getHistoryUV = (at: Node<'vec2'>, closest: Node<'vec2'>) => {
    const before = getHistoryUV(at, closest).toVar()
    const phase = (config.thinLines.isFollowed ? at.sub(before) : motion.xy.mul(0.5)).mul(size).fract()
    const near = phase.max(phase.oneMinus())
    Reflect.set(upscaler, 'currentFrameWeight', near.x.mul(near.y).oneMinus().div(0.75).mul(between).add(weights.still).max(lightFade.weight))
    return before
  }
}
