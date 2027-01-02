import { FloatType, Matrix4, NearestFilter, NodeMaterial, QuadMesh, RedFormat, RendererUtils, RenderTarget, Vector2, Vector3, Vector4, type Node, type NodeBuilder, type NodeFrame, type PerspectiveCamera, type TextureNode, type UniformNode } from 'three/webgpu'
import { abs, acos, clamp, context, cos, cross, dot, exp2, float, Fn, fract, If, int, interleavedGradientNoise, isBackgroundDepth, ivec2, log2, Loop, mat3, max, min, mix, normalize, PI, pow, rand, screenCoordinate, select, sin, texture, textureSize, uniform, uv, vec2, vec3 } from 'three/tsl'
import GTAONode from 'three/addons/tsl/display/GTAONode.js'
import { config } from '../config'

/** A sample reads the next smaller depth picture for every doubling of its distance in drawn pixels beyond two to the power of this */
const smallFrom = 3
/** The smaller depth pictures lie side by side in one picture: the half one on the left, the others below each other on its right */
const mostLevels = 4

/** The pattern of the samples in one drawing after another, as shares of the angle between two directions and of the pattern along them; they are those of GTAONode, which picks them by the number of the frame */
const turns = [60, 300, 180, 240, 120, 0].map((degrees) => degrees / 360)
const shifts = [0, 0.5, 0.25, 0.75]

/** The two ways along a slice, as GTAONode names their horizons */
const sides: ('x' | 'y')[] = ['x', 'y']

type Float = Node<'float'>
type Vec2 = Node<'vec2'>

/**
 * The dark corners of three.js' GTAONode with the same samples, weights and noise, and less work for each sample: the place of a sample comes from the
 * depth in metres with four multiplications instead of two matrices, depths are read by pixel number, and the sky is left out without any sample.
 * With config.corners.levels the samples that lie far from their pixel read depth pictures of a half to a sixteenth of the width, which hold every
 * 2nd to 16th pixel of the drawn depth unchanged, so that pixels beside each other read memory beside each other; slices is the number of directions.
 * The pattern turns with every drawing and not with every frame, as a pass that is drawn in every second frame would else only get half of the turns.
 * In the frames between two drawings carry() moves the corners to where their pixels are now and finds only those anew that were outside the picture.
 *
 * Derived from three.js r188, examples/jsm/tsl/display/GTAONode.js, MIT licence, Copyright 2010-2026 three.js authors. Smaller depth pictures for
 * far samples are the idea of XeGTAO (Intel, MIT licence); no code is taken from it.
 */
export function leanCorners({ depth, normal, camera, motion }: { depth: TextureNode; normal: TextureNode; camera: PerspectiveCamera; /** The way of every pixel since the frame before, as the scene pass draws it */ motion: TextureNode }) {
  return new LeanCornersNode({ depth, normal, camera, motion })
}

export type LeanCorners = ReturnType<typeof leanCorners>

class LeanCornersNode extends GTAONode {
  private readonly seen: TextureNode
  private readonly motion: TextureNode
  private readonly facing: TextureNode
  private readonly eye: PerspectiveCamera
  /** The smaller depth pictures, in metres from the eye */
  private readonly small = new RenderTarget(1, 1, { depthBuffer: false, format: RedFormat, type: FloatType, minFilter: NearestFilter, magFilter: NearestFilter })
  private readonly smallNode = texture(this.small.texture)
  private readonly reducing = new NodeMaterial()
  private readonly reducer = new QuadMesh(this.reducing)
  /** The corners of the frame before, and the step that moves them along with the picture */
  private before: RenderTarget
  private readonly beforeNode: TextureNode
  private readonly carrying = new NodeMaterial()
  private readonly carrier = new QuadMesh(this.carrying)
  private carriedSamples = -1
  /** Where the eye was when the small depth pictures were drawn */
  private readonly smallFrom = new Matrix4()
  /** Of the projection: one by its two scales, and the two shifts of the picture */
  private readonly lens = uniform(new Vector4())
  private readonly stretch = uniform(new Vector2())
  /** The two numbers of the projection that turn a depth into metres */
  private readonly depths = uniform(new Vector2())
  /** Width of the half picture, and where the eighth and the sixteenth begin below the quarter */
  private readonly parts = uniform(new Vector3())
  private readonly smallSize = uniform(new Vector2())
  private readonly drawnSize = uniform(new Vector2())
  private readonly turn = uniform(0)
  private readonly shift = uniform(1)
  /** How often the corners were drawn */
  private drawings = 0
  private state: ReturnType<typeof RendererUtils.saveRendererState> | undefined = undefined

  constructor({ depth, normal, camera, motion }: { depth: TextureNode; normal: TextureNode; camera: PerspectiveCamera; motion: TextureNode }) {
    super(depth, normal, camera)
    this.motion = motion
    this.before = this.found.clone()
    this.before.texture.name = 'Corners / before'
    this.beforeNode = texture(this.before.texture)
    this.carrier.name = 'Corners / carried'
    if (config.corners.levels > mostLevels) throw new Error(`config.corners.levels is at most ${mostLevels}`)
    this.seen = depth
    this.facing = normal
    this.eye = camera
    this.small.texture.name = 'Corners / small depth'
    this.reducer.name = 'Corners / small depth'
  }

  setup(builder: NodeBuilder) {
    if (builder.renderer.reversedDepthBuffer || builder.renderer.logarithmicDepthBuffer) throw new Error('leanCorners reads a plain depth buffer only')
    const find = Fn(() => this.find())
    const kept: object = this
    const shared: object = Reflect.apply(Reflect.get(builder, 'getSharedContext'), builder, [])
    // what GTAONode keeps for compiling again after another number of samples
    Reflect.set(kept, '_ao', find)
    Reflect.set(kept, '_sharedContext', shared)
    Reflect.set(kept, '_currentSamples', this.samples.value)
    const material: NodeMaterial = Reflect.get(kept, '_material')
    material.contextNode = context(shared)
    material.fragmentNode = find()
    material.needsUpdate = true
    this.reducing.fragmentNode = this.reduce()
    return this.getTextureNode()
  }

  setSize(width: number, height: number) {
    super.setSize(width, height)
    const { width: drawn, height: high } = this.found
    this.before.setSize(drawn, high)
  }

  /** Instead of updateBefore, in a frame that finds no corners anew: moves those of the frame before to where their pixels are now. What was outside the picture then is found now, or the edge that comes into view while turning would flicker */
  carry({ renderer }: NodeFrame) {
    if (!renderer) return
    this.setLens()
    if (this.carriedSamples !== this.samples.value) this.prepareCarrying()
    // while the eye rests, at most something that moves comes into the picture, and the small depths of the frame before are near enough for it
    if (config.corners.levels > 0 && !this.smallFrom.equals(this.eye.matrixWorld)) this.drawSmall(renderer)
    const [from, to] = [this.found, this.before]
    this.beforeNode.value = from.texture
    this.state = RendererUtils.resetRendererState(renderer, RendererUtils.saveRendererState(renderer, this.state))
    renderer.setClearColor(0xffffff, 1)
    renderer.setRenderTarget(to)
    this.carrier.render(renderer)
    RendererUtils.restoreRendererState(renderer, this.state)
    // the moved corners are the ones to show, and the next drawing goes over them
    const kept: object = this
    Reflect.set(kept, '_aoRenderTarget', to)
    this.before = from
    this.getTextureNode().value = to.texture
  }

  updateBefore(frame: NodeFrame) {
    const { renderer } = frame
    if (!renderer) return undefined
    this.setLens()
    if (this.useTemporalFiltering) this.turnPattern()
    if (config.corners.levels > 0) this.drawSmall(renderer)
    return super.updateBefore(frame)
  }

  dispose() {
    super.dispose()
    this.small.dispose()
    this.before.dispose()
    this.reducing.dispose()
    this.carrying.dispose()
  }

  /** The picture that the corners are drawn into and shown from */
  private get found(): RenderTarget {
    const kept: object = this
    return Reflect.get(kept, '_aoRenderTarget')
  }

  private setLens() {
    const { elements } = this.eye.projectionMatrix
    this.lens.value.set(1 / elements[0], 1 / elements[5], elements[8], elements[9])
    this.stretch.value.set(elements[0], elements[5])
    this.depths.value.set(elements[10], elements[14])
  }

  /** The step of carry(), with the same samples as the drawing itself */
  private prepareCarrying() {
    const kept: object = this
    this.carriedSamples = this.samples.value
    this.carrying.contextNode = context(Reflect.get(kept, '_sharedContext'))
    this.carrying.fragmentNode = Fn(() => this.move())()
    this.carrying.needsUpdate = true
  }

  /** The light of a pixel as it was found a frame ago where the pixel was then; the motion picture holds the way in half pictures and upside down */
  private move() {
    const at = uv()
    const was = at.sub(this.motion.sample(at).xy.mul(vec2(0.5, -0.5))).toConst()
    // half a pixel inside, as beyond it the edge would be repeated
    const edge = vec2(0.5).div(vec2(textureSize(this.beforeNode, 0))).toConst()
    const light = float(1).toVar()
    If(was.x.greaterThan(edge.x).and(was.x.lessThan(edge.x.oneMinus())).and(was.y.greaterThan(edge.y)).and(was.y.lessThan(edge.y.oneMinus())), () => {
      light.assign(this.beforeNode.sample(was).r)
    }).Else(() => {
      light.assign(this.find())
    })
    return light
  }

  private turnPattern() {
    this.turn.value = turns[this.drawings % turns.length]
    this.shift.value = shifts[this.drawings % shifts.length]
    this.drawings++
  }

  private drawSmall(renderer: NonNullable<NodeFrame['renderer']>) {
    const { width, height } = this.seen.value
    const [half, quarter, eighth, sixteenth] = [2, 4, 8, 16].map((share) => ({ width: Math.ceil(width / share), height: Math.ceil(height / share) }))
    this.drawnSize.value.set(width, height)
    this.smallFrom.copy(this.eye.matrixWorld)
    this.parts.value.set(half.width, quarter.height, quarter.height + eighth.height)
    this.smallSize.value.set(half.width + quarter.width, Math.max(half.height, quarter.height + eighth.height + sixteenth.height))
    this.small.setSize(this.smallSize.value.x, this.smallSize.value.y)
    this.state = RendererUtils.resetRendererState(renderer, RendererUtils.saveRendererState(renderer, this.state))
    renderer.setRenderTarget(this.small)
    this.reducer.render(renderer)
    RendererUtils.restoreRendererState(renderer, this.state)
  }

  /** One pixel of the smaller depth pictures: the drawn depth in the middle of what it stands for, in metres */
  private reduce() {
    const at = uv().mul(this.smallSize).floor().toConst()
    const isHalf = at.x.lessThan(this.parts.x)
    const level = select(isHalf, float(1), select(at.y.lessThan(this.parts.y), float(2), select(at.y.lessThan(this.parts.z), float(3), float(4)))).toConst()
    const step = exp2(level).toConst()
    const from = at.sub(startOf({ level, parts: this.parts })).mul(step).add(step.mul(0.5)).min(this.drawnSize.sub(1))
    return this.metres(this.seen.load(ivec2(from)).r)
  }

  private metres(depth: Float) {
    return this.depths.y.div(depth.add(this.depths.x))
  }

  /** Where a point of the picture lies, seen from the eye */
  private place({ at, far }: { at: Vec2; far: Float }) {
    const aside = vec2(at.x.mul(2).sub(1), at.y.mul(-2).add(1)).add(this.lens.zw).mul(this.lens.xy).mul(far)
    return vec3(aside, far.negate())
  }

  /** Metres from the eye to what is drawn at a point; level is the number of halvings of the depth picture that is read */
  private read({ at, level, size }: { at: Vec2; level: Float | undefined; size: Vec2 }) {
    const pixel = at.mul(size).floor().clamp(vec2(0), size.sub(1)).toConst()
    if (level === undefined) return this.metres(this.seen.load(ivec2(pixel)).r).toConst()
    const far = float(0).toVar()
    If(level.lessThan(0.5), () => {
      far.assign(this.metres(this.seen.load(ivec2(pixel)).r))
    }).Else(() => {
      far.assign(this.smallNode.load(ivec2(pixel.mul(exp2(level.negate())).floor().add(startOf({ level, parts: this.parts })))).r)
    })
    return far
  }

  /** The light that is left at a pixel, 1 for all of it */
  private find() {
    const { levels } = config.corners
    const samples = this.samples.value
    const usual = samples < 30 ? 3 : 5
    // without frames that are laid over each other the grain of fewer directions would stay
    const slices = this.useTemporalFiltering && config.corners.slices > 0 ? config.corners.slices : usual
    const steps = Math.ceil(samples / usual)
    const kept: object = this
    const share: UniformNode<'float'> = Reflect.get(kept, '_resolutionScale')
    const resolution: UniformNode<'vec2'> = Reflect.get(kept, '_resolution')
    const noise: TextureNode = Reflect.get(kept, '_noiseNode')
    const at = uv()
    const size = vec2(textureSize(this.seen, 0)).toConst()
    const light = float(1).toVar()
    const depth = float(0).toVar()
    const normalAt = at.toVar()

    If(share.lessThan(1), () => {
      // the nearest of the four depths under the pixel, and the normal of the same one, as in GTAONode
      const four = this.seen.gather().sample(at).toConst()
      const nearest = min(min(four.x, four.y), min(four.z, four.w)).toConst()
      depth.assign(nearest)
      const offset = four.w.equal(nearest).select(vec2(0.5, 0.5), four.z.equal(nearest).select(vec2(1.5, 0.5), four.y.equal(nearest).select(vec2(1.5, 1.5), vec2(0.5, 1.5)))).toConst()
      normalAt.assign(at.mul(size).sub(0.5).floor().add(offset).div(size))
    }).Else(() => {
      depth.assign(this.seen.sample(at).r)
    })

    If(isBackgroundDepth(depth).not(), () => {
      const middle = at.mul(size).floor().toConst()
      const far = this.metres(depth).toConst()
      const point = this.place({ at, far }).toConst()
      const upright = this.facing.sample(normalAt).rgb.normalize().toConst()
      const radius = this.radius
      const invRadius = radius.reciprocal().toConst()
      const toEye = normalize(point.negate()).toConst()
      // towards the eye by a share of the distance, so that a flat surface does not hide itself
      const lifted = point.add(toEye.mul(far.mul(0.0005))).toConst()
      const noiseSize = textureSize(noise, 0)
      const random = noise.sample(vec2(at.x, at.y.oneMinus()).mul(resolution.div(noiseSize))).xyz.mul(2).sub(1)
      const tangent = vec3(random.xy, 0).normalize()
      const kernel = mat3(tangent, vec3(tangent.y.negate(), tangent.x, 0), vec3(0, 0, 1))
      const jitter = fract(interleavedGradientNoise(screenCoordinate.add(this.shift)).add(rand(at.add(this.turn.mul(0.02))))).toConst()
      const sum = float(0).toVar()

      Loop({ start: int(0), end: int(slices), type: 'int', condition: '<' }, ({ i }) => {
        const angle = float(i).add(this.turn).div(slices).mul(PI).toConst()
        const aside = kernel.mul(vec3(cos(angle), sin(angle), 0)).toConst()
        // the way of the samples across the picture for the whole radius; it is straight, as aside has no depth
        const reach = vec2(aside.x.mul(this.stretch.x), aside.y.mul(this.stretch.y).negate()).mul(radius.mul(0.5).div(far)).toConst()
        const reachPixels = reach.mul(size).length().toConst()
        const across = normalize(cross(aside, toEye)).toConst()
        const along = cross(across, toEye).toConst()
        const leaning = upright.sub(across.mul(dot(upright, across))).toConst()
        const weight = leaning.length().toConst()
        const inSlice = leaning.div(max(weight, float(0.0001))).toConst()
        const sine = dot(inSlice, along).toConst()
        const cosine = clamp(dot(inSlice, toEye), 0, 1).toConst()
        const lean = sine.greaterThanEqual(0).select(float(1), float(-1)).mul(acos(cosine)).toConst()
        const flat = dot(toEye, cross(inSlice, across)).toConst()
        const horizons = vec2(flat, flat.negate()).toVar()

        // written out step by step, which the compiler would do with a loop of a fixed length too
        for (let j = 0; j < steps; j++) {
          const t = jitter.add(j).div(steps).toConst()
          const way = reach.mul(t.mul(t)).toConst()
          const halvings = levels > 0 ? log2(reachPixels.mul(t.mul(t)).max(1)).floor().sub(smallFrom).clamp(0, levels).toConst() : undefined
          for (const side of sides) {
            const spot = (side === 'x' ? at.add(way) : at.sub(way)).toConst()
            const delta = this.place({ at: spot, far: this.read({ at: spot, level: halvings, size }) }).sub(lifted).toConst()
            const length = delta.length().toConst()
            const height = dot(toEye, delta).div(max(length, float(0.0001)))
            const fading = min(length.mul(invRadius), 1).toConst()
            If(isInPicture({ at: spot, middle, size }).and(abs(delta.z).lessThan(this.thickness)), () => {
              horizons[side].assign(mix(max(horizons[side], height), horizons[side], fading.mul(fading)))
            })
          }
        }

        const ahead = acos(clamp(horizons.y, -1, 1)).toConst()
        const behind = acos(clamp(horizons.x, -1, 1)).negate().toConst()
        sum.addAssign(weight.mul(openness({ horizon: ahead, lean, sine, cosine }).add(openness({ horizon: behind, lean, sine, cosine })).mul(0.25)))
      })

      light.assign(pow(clamp(sum.div(slices), 0, 1), this.scale))
    })
    return light
  }
}

/** Where the picture of a level begins among the smaller depth pictures */
function startOf({ level, parts }: { level: Float; parts: Node<'vec3'> }): Vec2 {
  return vec2(select(level.greaterThan(1.5), parts.x, float(0)), select(level.greaterThan(3.5), parts.z, select(level.greaterThan(2.5), parts.y, float(0))))
}

/** Not outside the picture and not the pixel itself */
function isInPicture({ at, middle, size }: { at: Vec2; middle: Vec2; size: Vec2 }) {
  const pixel = at.mul(size).floor().toConst()
  return at.x.greaterThan(0).and(at.x.lessThan(1)).and(at.y.greaterThan(0)).and(at.y.lessThan(1)).and(pixel.x.notEqual(middle.x).or(pixel.y.notEqual(middle.y)))
}

/** Light from one side of a slice up to its horizon, weighted by how it falls on the surface (Activision GTAO, equation 7) */
function openness({ horizon, lean, sine, cosine }: { horizon: Float; lean: Float; sine: Float; cosine: Float }): Float {
  return cos(horizon.mul(2).sub(lean)).negate().add(cosine).add(horizon.mul(2).mul(sine))
}
