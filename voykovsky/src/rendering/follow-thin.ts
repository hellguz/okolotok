import type { Node } from 'three/webgpu'
import { bool, float, If, int, mix, perspectiveDepthToViewZ, select, vec2, vec4, viewZToPerspectiveDepth } from 'three/tsl'
import type TAAUNode from 'three/addons/tsl/display/TAAUNode.js'

type Sample = (at: Node<'vec2'>) => Node<'vec4'>
type Sharpen = (from: { sample: Sample; at: Node<'vec2'>; size: Node<'vec2'> }) => Node<'vec4'>

/** Drawn pixels in which a fine thing is looked for, seen from the one that is shown */
const around = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]
/** Smallest change of depth that counts as another thing, as in TAAUNode */
const depthStep = 0.0005
/** Drawn pixels per frame between which a fine thing goes over from the collected picture to the new one */
const pace = { from: 0.1, to: 0.6 }

/**
 * Keeps twigs, leaves and mesh fences visible in motion. The collected picture cannot hold them: every frame shifts it by a part of a pixel and
 * cuts it to the colours around, which washes out all that is about a pixel wide. So while they move, the new frame alone shows them; they stand still in the collected one.
 * three.js 0.188 also moves see-through lines along with what is behind them, because they leave no depth, see markThin.
 */
export function followThin({ upscaler, sharpen }: { upscaler: TAAUNode; sharpen: Sharpen }) {
  const reprojection = Reflect.get(upscaler, '_reprojection')
  const nearFar: Node<'vec2'> = Reflect.get(upscaler, '_cameraNearFar')
  const jitter: Node<'vec2'> = Reflect.get(upscaler, '_jitterOffset')
  const history = Reflect.get(upscaler, '_historyTextureNode')
  const drawn = Reflect.get(upscaler, 'beautyNode')
  const { depthNode, velocityNode } = reprojection
  const getPreviousDepth = reprojection.getPreviousDepth.bind(reprojection)
  const sampleHistory = history.sample.bind(history)
  const found: Record<'nearness' | 'solid' | 'share', Node<'float'>> & { at: Node<'vec2'> } = { nearness: float(0), solid: float(0), share: float(0), at: vec2(0) }

  reprojection.getHistoryUV = (at: Node<'vec2'>, closest: Node<'vec2'>) => {
    const size = vec2(velocityNode.size()).toVar()
    const middle = at.mul(size).sub(jitter.add(0.5)).round().toVar()
    const solid = depthNode.load(closest).r.toVar()
    const moved = velocityNode.load(closest).xy.toVar()
    // only what is nearer than the closest solid thing counts
    const nearness = perspectiveDepthToViewZ(solid, nearFar.x, nearFar.y).negate().reciprocal().toVar()
    const isThin = bool(false).toVar()
    for (const [x, y] of around) {
      const other = velocityNode.load(middle.add(vec2(x, y)).clamp(vec2(0), size.sub(1))).toVar()
      If(other.z.greaterThan(nearness), () => {
        nearness.assign(other.z)
        moved.assign(other.xy)
        isThin.assign(true)
      })
    }
    found.at = at
    found.solid = solid
    found.nearness = select(isThin, nearness, float(0)).toVar()
    found.share = select(isThin, moved.mul(0.5).mul(size).length().smoothstep(pace.from, pace.to), float(0)).toVar()
    return at.sub(moved.mul(vec2(0.5, -0.5)))
  }

  // the depth of the last frame lacks the lines too, so a line counts as new only where something nearer than itself stood before
  reprojection.getPreviousDepth = (at: Node<'vec2'>, range: Node<'vec2'>) => {
    const before = getPreviousDepth(at, range).toVar()
    const { nearness, solid, share } = found
    const own = viewZToPerspectiveDepth(nearness.max(0.00001).reciprocal().negate(), range.x, range.y)
    // contrast is kept where the picture is all old or all new, a mixture would leave dots
    const kept = select(share.greaterThan(0).and(share.lessThan(0.99)), solid.add(1), solid)
    return select(nearness.greaterThan(0).and(own.sub(before).lessThan(depthStep)), kept, before)
  }

  history.sample = (at: Node<'vec2'>) => {
    const colour = sampleHistory(at).toVar()
    If(found.share.greaterThan(0), () => {
      const size = vec2(velocityNode.size())
      const now = sharpen({ sample: (place) => vec4(drawn.sample(place).level(int(0))), at: found.at.sub(jitter.div(size)), size })
      colour.assign(mix(colour, now, found.share))
    })
    return colour
  }
}
