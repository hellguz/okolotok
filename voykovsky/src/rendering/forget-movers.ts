import { HalfFloatType, NearestFilter, RenderTarget, Vector2, type Node, type WebGPURenderer } from 'three/webgpu'
import { If, bool, texture, uniform, vec2 } from 'three/tsl'
import type TAAUNode from 'three/addons/tsl/display/TAAUNode.js'
import { moversSeen } from './movers-seen'

/** Pixels of the last picture in which a mover is looked for */
const around = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]
/** Drawn pixels per frame from which a mover also takes its soft edge along; the edge of a standing one must stay calm */
const leastPace = 0.5
/** Outside the picture, where nothing has been collected */
const nowhere = -10

/** Starts anew where a mover has just gone away: three.js 0.188 keeps the collected colour wherever near and far lie side by side, so trams left their colours in the leaves behind them for about a second. Call it after sharpenHistory */
export function forgetMovers(upscaler: TAAUNode) {
  const reprojection = Reflect.get(upscaler, '_reprojection')
  const { velocityNode } = reprojection
  const target = new RenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter })
  target.texture.name = 'Motion of the last picture'
  const last = texture(target.texture)
  const size = uniform(new Vector2(1, 1))
  const hadMovers = uniform(0)

  const getHistoryUV = reprojection.getHistoryUV.bind(reprojection)
  reprojection.getHistoryUV = (at: Node<'vec2'>, closest: Node<'vec2'>) => {
    const before = getHistoryUV(at, closest).toVar()
    If(hadMovers.greaterThan(0).and(velocityNode.load(closest).z.greaterThan(-0.5)), () => {
      const middle = before.mul(size).floor().toVar()
      const isUncovered = bool(false).toVar()
      for (const [x, y] of around) {
        const other = last.load(middle.add(vec2(x, y)).clamp(vec2(0), size.sub(1))).toVar()
        const isMiddle = x === 0 && y === 0
        const isMover = other.z.lessThan(-0.5)
        isUncovered.assign(isUncovered.or(isMiddle ? isMover : isMover.and(other.xy.mul(0.5).mul(size).length().greaterThan(leastPace))))
      }
      If(isUncovered, () => {
        before.assign(vec2(nowhere))
      })
    })
    return before
  }

  const update = reprojection.update.bind(reprojection)
  reprojection.update = (renderer: WebGPURenderer) => {
    update(renderer)
    hadMovers.value = moversSeen.trams + moversSeen.cars + moversSeen.people
    if (hadMovers.value === 0) return
    const motion = velocityNode.value
    const { width, height } = motion.image
    if (target.width !== width || target.height !== height) {
      target.setSize(width, height)
      size.value.set(width, height)
      renderer.initRenderTarget(target)
    }
    renderer.copyTextureToTexture(motion, target.texture)
  }

  const dispose = reprojection.dispose.bind(reprojection)
  reprojection.dispose = () => {
    dispose()
    target.dispose()
  }
}
