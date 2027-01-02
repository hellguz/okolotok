import type { Node, NodeBuilder, NodeFrame, TextureNode, PerspectiveCamera } from 'three/webgpu'
import { bool, float, Fn, If, int, luminance, max, mix, perspectiveDepthToViewZ, projectionDepth, safeHalfFloat, select, textureSize, uniform, uv, vec2, vec3, vec4, viewZToPerspectiveDepth } from 'three/tsl'
import TAAUNode from 'three/addons/tsl/display/TAAUNode.js'
import { MathUtils, Matrix4 } from 'three/webgpu'
import { config } from '../config'
import { linePixel } from '../materials/line-pixel'
import { shownPixel } from '../materials/shown-pixel'
import { lightFade } from './light-fade'
import { sampleSharp } from './sample-sharp'

/** Drawn pixels beside the nearest one in which depth and motion are read, and those whose colours are read */
const cross = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]
const block = [[0, 0], [-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]
/** Smallest change of depth that counts as another thing, and the least difference of depth around a pixel that makes it an outline, as in TAAUNode */
const depthStep = 0.0005
const outlineStep = 0.001
/** Drawn pixels per frame between which a fine thing goes over from the collected picture to the new one, as in follow-thin.ts */
const thinPace = { from: 0.1, to: 0.6 }
/** Shares of the way that twigs and wires get thinner per frame once the camera stands, and wider again when it moves */
const lineEase = { thinner: 0.15, wider: 0.6 }
/** Least sum of the weights of the nine samples for which their weighed mean is trusted; below it the nearest sample stands in */
const leastWeight = 0.15
/** Drawn pixels over which a frame without a collected picture is smoothed: all nine around the nearest one lie within, so nothing jumps from pixel to pixel */
const softReach = 1.5
/** Samples that a picture without a collected one counts as, so that the first new ones do not bring their grain */
const fewest = 4
/** Shortest and longest pattern of shifts of the camera, in frames */
const pattern = { shortest: 8, longest: 32 }

/**
 * Temporal upscaling of our own, built on the frame of TAAUNode of three.js 0.188 (shifts of the camera, the two pictures of full size, the depth of the last frame).
 * What differs: a new frame counts in a shown pixel by how near its closest drawn pixel lies, so that a standing picture collects every shown pixel from the samples that fell on it;
 * the collected picture knows how many samples it stands for, so it sharpens fast after a stop; its colour may differ from the colours around by more while nothing moves; fine things with a motion of their own are found in the same five reads as the depth;
 * the pattern of shifts is as long as the drawn pixels are large; and while the camera stands, twigs, wires and fences are drawn as thin as a shown pixel (materials/line-pixel.ts).
 * All numbers are in config.upscaling and are read every frame.
 */
export class FineUpscaler extends TAAUNode {
  private readonly values = { weight: uniform(1), between: uniform(0), moving: uniform(0), widest: uniform(0), tightest: uniform(0), fastPace: uniform(1), thinNew: uniform(0), reach: uniform(1), lobe: uniform(0), exposure: uniform(1) }
  private frames = 0
  private readonly eyeBefore = new Matrix4()

  constructor({ picture, depth, motion, camera }: { picture: TextureNode; depth: TextureNode; motion: TextureNode; camera: PerspectiveCamera }) {
    super(picture, depth, motion, camera)
  }

  setViewOffset(drawnWidth: number, drawnHeight: number) {
    const parts: TAAUNode = this
    const shownWidth: number = Reflect.get(parts, '_historyRenderTarget').width
    // a shown pixel needs the same number of samples whatever the size of the drawn ones
    const length = MathUtils.clamp(Math.round(config.upscaling.perPixel * Math.max(shownWidth / drawnWidth, 1) ** 2), pattern.shortest, pattern.longest)
    Reflect.set(parts, '_jitterIndex', this.frames++ % length)
    super.setViewOffset(drawnWidth, drawnHeight)
    // lines thinner than a drawn pixel are broken in a single frame, which is all that shows of them in motion
    const eye = this.camera.matrixWorld
    const isStanding = eye.equals(this.eyeBefore)
    this.eyeBefore.copy(eye)
    const drawnShare = MathUtils.clamp(drawnWidth / Math.max(shownWidth, 1), 0.01, 1)
    shownPixel.value = drawnShare
    const thinnest = Math.min(Math.max(drawnShare, config.upscaling.lines), 1)
    linePixel.value += isStanding ? (thinnest - linePixel.value) * lineEase.thinner : (1 - linePixel.value) * lineEase.wider
  }

  dispose() {
    linePixel.value = 1
    shownPixel.value = 1
    super.dispose()
  }

  updateBefore(frame: NodeFrame) {
    const { values } = this
    const { weight, between, moving, widest, tightest, fastPace, thinNew, reach, lobe } = config.upscaling
    Object.entries({ weight, between, moving, widest, tightest, fastPace, thinNew, reach, lobe }).forEach(([name, value]) => { Reflect.get(values, name).value = value })
    values.exposure.value = frame.renderer?.toneMappingExposure ?? 1
    return super.updateBefore(frame)
  }

  setup(builder: NodeBuilder) {
    const shown = super.setup(builder)
    const parts: TAAUNode = this
    Reflect.get(parts, '_resolveMaterial').fragmentNode = this.collect()
    return shown
  }

  /** One shown pixel from the new frame and the collected picture */
  private collect() {
    const { beautyNode: drawn, depthNode, velocityNode, values } = this
    const parts: TAAUNode = this
    const history: TextureNode = Reflect.get(parts, '_historyTextureNode')
    const jitter: Node<'vec2'> = Reflect.get(parts, '_jitterOffset')
    const nearFar: Node<'vec2'> = Reflect.get(parts, '_cameraNearFar')
    const reprojection = Reflect.get(parts, '_reprojection')
    return Fn(() => {
      const at = uv()
      const drawnSize = vec2(textureSize(drawn)).toVar()
      const shownSize = vec2(textureSize(history)).toVar()
      const last = drawnSize.sub(1).toVar()
      const place = at.mul(drawnSize).toVar()
      // the drawn pixel (m, n) was drawn at m + 0.5 + jitter
      const shift = jitter.add(0.5)
      const middle = place.sub(shift).round().toVar()

      // the nearest solid thing in the cross decides the motion, so that outlines move with what is in front
      const closest = float(2).toVar()
      const farthest = float(-1).toVar()
      const moved = vec2(0).toVar()
      const marks = cross.map(([x, y]) => {
        const texel = middle.add(vec2(x, y)).clamp(vec2(0), last).toVar()
        const depth = projectionDepth(depthNode.load(texel).r, nearFar.x, nearFar.y).toVar()
        const motion = vec4(velocityNode.load(texel)).toVar()
        If(depth.lessThan(closest), () => {
          closest.assign(depth)
          moved.assign(motion.xy)
        })
        farthest.assign(farthest.max(depth))
        return motion
      })
      // see-through lines leave no depth and leaves are cut out of cards: both say in the motion picture how near they are, see mark-thin.ts
      const nearness = perspectiveDepthToViewZ(closest, nearFar.x, nearFar.y).negate().reciprocal().toVar()
      const isThin = bool(false).toVar()
      for (const mark of marks) {
        If(mark.z.greaterThan(nearness), () => {
          nearness.assign(mark.z)
          moved.assign(mark.xy)
          isThin.assign(true)
        })
      }

      const before = at.sub(moved.mul(vec2(0.5, -0.5))).toVar()
      const previous = float(reprojection.getPreviousDepth(before, nearFar)).toVar()
      const isInside = before.greaterThanEqual(0).all().and(before.lessThanEqual(1).all())
      const front = select(isThin, viewZToPerspectiveDepth(nearness.max(0.00001).reciprocal().negate(), nearFar.x, nearFar.y), closest).toVar()
      // something nearer stood here in the last frame, so the collected picture shows that and not this
      const isUncovered = front.sub(previous).greaterThan(depthStep)
      const isOutline = farthest.sub(closest).greaterThan(outlineStep).and(isThin.not())
      const isKnown = isInside.and(isOutline.or(isUncovered.not())).toVar()
      
      // the nine drawn pixels around, weighed twice: within reach of the shown pixel (sharp) and over the drawn pixels around it (soft)
      const ratio = shownSize.x.div(drawnSize.x).max(1).toVar()
      const narrow = ratio.mul(ratio).div(values.reach.mul(values.reach)).toVar()
      const sharp = { sum: vec4(0).toVar(), weight: float(0).toVar() }
      const soft = { sum: vec4(0).toVar(), weight: float(0).toVar() }
      const first = vec4(0).toVar()
      const second = vec4(0).toVar()
      const nearest = vec4(0).toVar()
      const lowest = vec4(0).toVar()
      const highest = vec4(0).toVar()
      const hit = float(0).toVar()
      block.forEach(([x, y], i) => {
        const tap = middle.add(vec2(x, y)).toVar()
        const colour = vec4(safeHalfFloat(drawn.load(tap.clamp(vec2(0), last)))).toVar()
        const away = place.sub(tap.add(shift)).toVar()
        const distance = away.dot(away).toVar()
        const near = weigh(distance.mul(narrow)).toVar()
        // samples beyond the reach count against the pixel, which keeps what is collected as sharp as a picture drawn in full
        const fine = near.sub(weigh(distance.mul(narrow).mul(0.25)).sub(near).mul(values.lobe)).toVar()
        const coarse = weigh(distance.div(softReach * softReach)).toVar()
        sharp.sum.addAssign(colour.mul(fine))
        sharp.weight.addAssign(fine)
        soft.sum.addAssign(colour.mul(coarse))
        soft.weight.addAssign(coarse)
        first.addAssign(colour)
        second.addAssign(colour.mul(colour))
        if (i === 0) {
          nearest.assign(colour)
          lowest.assign(colour)
          highest.assign(colour)
          hit.assign(near)
          return
        }
        lowest.assign(lowest.min(colour))
        highest.assign(highest.max(colour))
      })
      const smooth = soft.sum.div(soft.weight.max(0.0001)).toVar()
      const exact = select(sharp.weight.greaterThan(leastWeight), sharp.sum.div(sharp.weight.max(leastWeight)).clamp(lowest, highest), nearest).toVar()

      // the collected colour is cut to the colours around: narrowly while the picture moves, widely while it stands
      const mean = first.div(block.length).toVar()
      const spread = second.div(block.length).sub(mean.mul(mean)).max(0).sqrt().toVar()
      const pace = at.sub(before).mul(shownSize).length().toVar()
      const quick = pace.div(values.fastPace).saturate().toVar()
      const width = mix(values.widest, values.tightest, quick).toVar()
      const low = select(isThin, lowest, mean.sub(spread.mul(width)).max(lowest)).toVar()
      const high = select(isThin, highest, mean.add(spread.mul(width)).min(highest)).toVar()
      const kept = vec4(sampleSharp({ sample: (place) => history.sample(place), at: before, size: shownSize })).toVar()
      const old = safeHalfFloat(kept).rgb.mul(lightFade.gain).toVar()
      const cut = cutTo({ colour: old, low: low.rgb, high: high.rgb })

      const past = cut

      // fine things in motion come from the new frame alone, see follow-thin.ts
      const fresh = select(isThin, moved.mul(0.5).mul(drawnSize).length().smoothstep(thinPace.from, thinPace.to).mul(values.thinNew), float(0)).toVar()
      const shownBefore = vec3(past).toVar()
      If(fresh.greaterThan(0), () => {
        const frame = sampleSharp({ sample: (place) => vec4(drawn.sample(place).level(int(0))), at: at.sub(jitter.div(drawnSize)), size: drawnSize })
        shownBefore.assign(mix(past, safeHalfFloat(frame).rgb, fresh))
      })

      // alpha of the collected picture holds how many samples it stands for, as a share of the most, so that a fresh one sharpens within a few frames and a full one stays calm
      const most = values.weight.reciprocal().toVar()
      const collected = kept.a.saturate().mul(most).max(fewest).toVar()
      const share = hit.div(collected.add(hit)).toVar()
      // a collected picture that lands between its pixels is softened by reading it, and more so the faster it moves, so the new frame counts for more there
      const phase = at.sub(before).mul(shownSize).fract().toVar()
      const off = phase.max(phase.oneMinus()).toVar()
      const between = off.x.mul(off.y).oneMinus().div(0.75).mul(values.between).div(ratio.mul(ratio))
      const weight = select(isKnown, share.add(between).add(quick.mul(values.moving)).max(lightFade.weight).saturate(), float(1)).toVar()
      const stands = collected.add(hit).mul(share.add(0.0001)).div(weight.add(0.0001)).clamp(fewest, most)
      const count = mix(select(isKnown, stands, float(fewest)), float(fewest), fresh).mul(values.weight)
      const now = select(isKnown, exact, smooth).rgb.toVar()

      // bright pixels count for less, so that glints do not flicker
      const newShare = weight.div(luminance(now).mul(values.exposure).add(1)).toVar()
      const oldShare = weight.oneMinus().div(luminance(shownBefore).mul(values.exposure).add(1)).toVar()
      return vec4(now.mul(newShare).add(shownBefore.mul(oldShare)).div(newShare.add(oldShare).max(0.00001)), count)
    })()
  }
}

/** Weight of a sample at this squared distance, as a share of the squared reach: 1 in the middle and falling smoothly to 0 */
function weigh(squared: Node<'float'>) {
  const left = squared.oneMinus().max(0)
  return left.mul(left)
}

/** Moves a colour towards the middle between low and high until it lies between them, which keeps its hue */
function cutTo({ colour, low, high }: { colour: Node<'vec3'>; low: Node<'vec3'>; high: Node<'vec3'> }) {
  const centre = low.add(high).mul(0.5).toVar()
  const reach = high.sub(low).mul(0.5).add(0.0000001).toVar()
  const offset = colour.sub(centre).toVar()
  const parts = offset.div(reach).abs().toVar()
  const most = max(parts.x, parts.y, parts.z)
  return select(most.greaterThan(1), centre.add(offset.div(most)), vec3(colour))
}
