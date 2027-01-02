import type { LightShadow, Node, NodeBuilder, Texture } from 'three/webgpu'
import { add, cos, Fn, If, interleavedGradientNoise, objectGroup, renderGroup, screenCoordinate, sin, texture, uniform, vec2 } from 'three/tsl'
import { config } from '../config'
import { findShortcuts } from './find-shortcuts'

/** Pictures until the noise repeats, and the step that spreads it best */
const [cycle, stride] = [64, 5.588238]
/** Angle between two samples of the disc, as vogelDiskSample of three.js has it */
const goldenAngle = 2.399963229728653

/** Numbers of samples at which a program stops adding: those of the steps of the sun shadows in detail-parts.ts. A program holds the most that any of them asks for, and the config says while the page runs how many of them count */
const steps = [2, 4, 5]
/** The share of one sample in the sum, which also says how many of them count; the same for every map and object */
const share = uniform(0).setGroup(renderGroup).onRenderUpdate(() => 1 / config.shadow.samples)

/** Soft shadow edges like the ones of three, but with noise that changes with every picture, so that the temporal anti-aliasing averages it instead of showing a dot pattern */
export function createShadowFilter(shadow: LightShadow) {
  // it changes with every picture, so kept per object it would be sent to the chip again for each of them
  const shift = uniform(0).setGroup(config.shadow.sharesNoise ? renderGroup : objectGroup).onFrameUpdate(({ frameId }) => (frameId % cycle) * findPace())
  const width = uniform(0).onRenderUpdate(() => shadow.radius / shadow.mapSize.x)
  // the same for a number of samples that follows the config
  const narrow = uniform(0).onRenderUpdate(() => shadow.radius / shadow.mapSize.x / Math.sqrt(config.shadow.samples))
  return Fn(({ depthTexture, shadowCoord }: { depthTexture: Texture; shadowCoord: Node<'vec3'> }, builder: NodeBuilder) => {
    const fixed = findShortcuts(builder).shadowSamples
    const isLive = fixed === undefined && steps.includes(config.shadow.samples)
    const turn = interleavedGradientNoise(screenCoordinate.xy.add(shift)).mul(Math.PI * 2).toVar()
    // the disc of vogelDiskSample, turned as a whole: one sine and cosine for all samples instead of a pair and a root for each
    const spread = isLive ? narrow : width
    const [across, down] = [vec2(cos(turn), sin(turn)).mul(spread).toVar(), vec2(sin(turn).negate(), cos(turn)).mul(spread).toVar()]
    const read = (place: Node<'vec2'>) => texture(depthTexture, shadowCoord.xy.add(place)).compare(shadowCoord.z).x
    // a material with a number of its own keeps it for good, written into its program
    if (!isLive) {
      const count = fixed ?? config.shadow.samples
      return sum(Array.from({ length: count }, (_, i) => read(placeOnDisc({ i, count, across, down })))).div(count)
    }
    // the number of the config can change while the page runs, and a new program for everything that is lit would take seconds: so the samples come in the portions of the steps, and those beyond the number are left out by a question that is the same for every pixel. The disc of fewer samples is the same one spread wider, which the width takes in, so the places stay numbers of the program
    const most = steps[steps.length - 1]
    const taps = Array.from({ length: most }, (_, i) => () => read(placeOnDisc({ i, count: 1, across, down })))
    const lit = sum(taps.slice(0, steps[0]).map((tap) => tap())).toVar()
    steps.slice(1).forEach((end, i) => {
      If(share.lessThan(1 / (steps[i] + 0.5)), () => {
        lit.addAssign(sum(taps.slice(steps[i], end).map((tap) => tap())))
      })
    })
    return lit.mul(share)
  })
}

function sum(samples: Node<'float'>[]) {
  const [first, ...others] = samples
  return others.reduce<Node<'float'>>((total, sample) => add(total, sample), first)
}

/** Only a picture collected over time averages changing noise; any other would flicker */
function findPace() {
  return config.picture.smoothing === 'temporal' ? stride : 0
}

/** Sample i of a disc of count samples, whose axes are turned and as long as the disc is wide */
function placeOnDisc({ i, count, across, down }: { i: number; count: number; across: Node<'vec2'>; down: Node<'vec2'> }) {
  const reach = Math.sqrt((i + 0.5) / count)
  return across.mul(Math.cos(i * goldenAngle) * reach).add(down.mul(Math.sin(i * goldenAngle) * reach))
}
