import { NoToneMapping, RenderPipeline, SRGBColorSpace, Vector2, type MRTNode, type Node, type PassNode, type PerspectiveCamera, type RTTNode, type Scene, type TextureNode, type WebGPURenderer } from 'three/webgpu'
import { convertToTexture, float, Fn, fract, luminance, mix, pass, renderOutput, rtt, screenCoordinate, screenSize, screenUV, texture, uniform, vec2, vec3, vec4 } from 'three/tsl'
import { ao } from 'three/addons/tsl/display/GTAONode.js'
import { fsr1 } from 'three/addons/tsl/display/FSR1Node.js'
import { fxaa } from 'three/addons/tsl/display/FXAANode.js'
import { smaa } from 'three/addons/tsl/display/SMAANode.js'
import { taau } from 'three/addons/tsl/display/TAAUNode.js'
import { traa } from 'three/addons/tsl/display/TRAANode.js'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { createLooks } from '../looks/create-looks'
import { createPhotoGlow } from './create-photo-glow'
import { developPhoto } from './develop-photo'
import { FineUpscaler } from './fine-upscaler'
import { forgetMovers } from './forget-movers'
import { keepHistory } from './keep-history'
import { leanCorners, type LeanCorners } from './lean-corners'
import type { Lighting } from './lighting'
import type { DeckRoad } from '../materials/find-deck-road'
import type { PondMirror } from '../world/water/pond-mirror'
import { mirrorInWater } from './mirror-in-water'
import { PictureChain } from './picture-chain'
import { samplesOf } from './samples-of'
import { writesNormals } from './scene-normals'
import { sharpenTones } from './sharpen-tones'
import { addSnowSparkle } from './snow-sparkle'
import { sharpenHistory } from './sharpen-history'

/** Gives back the detail that anti-aliasing smears: 0 is the strongest, 2 none */
const sharpness = 0.4

/** Scene pass with ambient occlusion, one kind of anti-aliasing, a touch of bloom and a photographic grade; outputs is what the scene pass draws */
export function createPipeline({ renderer, scene, camera, environment, lighting, outputs, smoothing, deckRoad, ponds }: { deckRoad?: DeckRoad; ponds?: PondMirror[]; renderer: WebGPURenderer; scene: Scene; camera: PerspectiveCamera; environment: Environment; lighting: Lighting; outputs: MRTNode; smoothing: string }) {
  const { hasOcclusion, hasGlow } = config.picture
  const scenePass = pass(scene, camera, { samples: samplesOf(smoothing) })
  scenePass.setMRT(outputs)
  const colour = scenePass.getTextureNode('output')
  // three.js keeps the programs of the scene by the pictures that a pass fills: a pass without the normals would have all of them written again, which takes seconds, so they stay also while the corners that read them are switched off
  if (writesNormals()) scenePass.getTextureNode('normal')
  const depth = scenePass.getTextureNode('depth')
  const corners = hasOcclusion ? darkenCorners({ scenePass, camera, environment, smoothing }) : undefined
  const hasMirror = config.water.hasMirror && config.weather.hasWetness
  // a finishing step fills every pixel once, so it needs no depth
  const flat = config.picture.sparesDepth ? { depthBuffer: false } : {}
  const lit = corners ? rtt(hasMirror ? mirrorInWater({ colour, depth, normal: scenePass.getTextureNode('normal'), light: corners.light, camera, environment, lighting, ponds }) : vec4(colour.rgb.mul(corners.light), 1), null, null, flat) : undefined
  const motion = scenePass.getTextureNode('velocity')
  const smooth = smoothing === 'temporal' ? collectOverTime({ picture: lit ?? colour, depth, motion, camera }) : lit ?? colour
  const sparkling = hasOcclusion && config.picture.hasSparkle && config.weather.hasSnow ? addSnowSparkle({ picture: smooth, depth, normal: scenePass.getTextureNode('normal'), camera, environment, deckRoad }) : undefined
  // glints are smaller than the pixels of the glow, so they have to be in a picture before it can gather them
  const glittering = sparkling ? rtt(sparkling, null, null, flat) : undefined
  const sharp = glittering ?? smooth
  const pipeline = new RenderPipeline(renderer)
  pipeline.outputColorTransform = false
  const glow = createPhotoGlow({ picture: sharp, renderer, environment, hasGlints: glittering !== undefined })
  const exposure = uniform(1).onRenderUpdate(() => renderer.toneMappingExposure)
  const photo = developPhoto((hasGlow ? sharp.rgb.add(glow.rgb) : sharp.rgb).mul(exposure))
  const graded = grade({ picture: renderOutput(vec4(photo, 1), NoToneMapping, SRGBColorSpace), environment })
  const drawn = rtt(graded, null, null, flat)
  const edges = smoothing === 'temporal' ? undefined : smoothEdges({ drawn, smoothing })
  // fewer drawn pixels leave a softer picture, which takes more sharpening
  const strength = uniform(sharpness).onRenderUpdate(() => (config.upscaling.isFine ? Math.max(sharpness + Math.log2(scenePass.getResolutionScale()) * config.upscaling.sharpens, 0) : sharpness))
  const last = edges ? sharpenEnlarged(edges.picture) : sharpenLast({ drawn, strength, flat })
  pipeline.outputNode = vec4(last.colour.add(createGrain()), 1)
  const looks = createLooks({ renderer, steps: last.forLooks, finished: last.finished, scenePass, smooth, camera })
  const steps = [...(corners ? [corners.occlusion] : []), ...(lit ? [lit] : []), ...(smoothing === 'temporal' ? [smooth] : []), ...(glittering ? [glittering] : []), glow, drawn, ...(edges?.steps ?? []), last.step]
  return new PictureChain({ smoothing, depth, pipeline, scenePass, scaled: [...(lit ? [lit] : []), ...(glittering && edges ? [glittering] : []), ...(edges?.scaled ?? [])], occlusion: corners?.occlusion, loading: edges?.loading ?? [], steps, looks })
}

/** Enlarges the picture and sharpens it, which takes steps of its own; the screen and the looks read what they draw */
function sharpenEnlarged(picture: TextureNode<'vec4'>) {
  const step = fsr1(picture, sharpness)
  return { step, colour: step.rgb, finished: Reflect.get(step, '_textureNode').value, forLooks: [step] }
}

/** Sharpening while the screen is filled, which saves a step. Only looks need the sharpened picture itself, so its own step is drawn for them alone */
function sharpenLast({ drawn, strength, flat }: { drawn: RTTNode; strength: Node<'float'>; flat: { depthBuffer?: boolean } }) {
  const step = rtt(sharpenPixel({ picture: texture(drawn.value), strength }), null, null, flat)
  // the screen never contains this step, so three.js would not give it anything to draw
  Reflect.get(step, '_quadMesh').material.fragmentNode = step.node
  return { step, colour: sharpenPixel({ picture: drawn, strength }).rgb, finished: step.value, forLooks: [drawn, step] }
}

/** The sharpened tones of the pixel that is being drawn */
function sharpenPixel({ picture, strength }: { picture: TextureNode<'vec4'>; strength: Node<'float'> }) {
  return Fn(() => vec4(sharpenTones({ read: (at) => picture.load(at).rgb, at: screenCoordinate.floor(), sharpness: strength }), 1))()
}

/** Half a step of the screen up or down, so that the slow change of a clear sky shows no bands */
function createGrain() {
  return fract(fract(screenCoordinate.x.mul(0.06711056).add(screenCoordinate.y.mul(0.00583715))).mul(52.9829189)).sub(0.5).div(255)
}

/** Anti-aliasing and upscaling from many frames that are each shifted a little */
function collectOverTime({ picture, depth, motion, camera }: { picture: TextureNode<'vec4'>; depth: TextureNode; motion: TextureNode; camera: PerspectiveCamera }) {
  if (!config.picture.hasUpscaling) return traa(picture, depth, motion, camera)
  const upscaler = config.upscaling.isFine ? new FineUpscaler({ picture: convertToTexture(picture), depth, motion, camera }) : taau(picture, depth, motion, camera)
  keepHistory(upscaler)
  if (config.picture.hasSharpHistory && !config.upscaling.isFine) sharpenHistory({ upscaler, motion })
  if (config.picture.forgetsMovers && !config.upscaling.isFine) forgetMovers(upscaler)
  return upscaler
}

/** Anti-aliasing within one frame, before it is enlarged; scaled are the pictures that must get the size of the drawn one, loading the tables that are read from files and steps what must be disposed of */
function smoothEdges({ drawn, smoothing }: { drawn: RTTNode; smoothing: string }) {
  if (smoothing === 'none') return { picture: drawn, scaled: [drawn], loading: [], steps: [] }
  if (smoothing === 'smaa') {
    const smoother = smaa(drawn)
    return { picture: smoother.getTextureNode(), scaled: [drawn], loading: [Reflect.get(smoother, '_areaTexture'), Reflect.get(smoother, '_searchTexture')], steps: [smoother] }
  }
  // several samples only help the outlines of shapes, not leaves cut out of a texture
  const smoothed = rtt(fxaa(drawn))
  return { picture: smoothed, scaled: [drawn, smoothed], loading: [], steps: [smoothed] }
}

/** Corners lose light from the surroundings, but not the sun */
function darkenCorners({ scenePass, camera, environment, smoothing }: { scenePass: PassNode; camera: PerspectiveCamera; environment: Environment; smoothing: string }) {
  const normal = scenePass.getTextureNode('normal')
  const depth = scenePass.getTextureNode('depth')
  const { isLean, levels, slices, follows } = config.corners
  if (!isLean && (levels > 0 || slices > 0 || follows)) throw new Error('config.corners.levels, slices and follows need isLean')
  const lean = isLean ? leanCorners({ depth, normal, camera, motion: scenePass.getTextureNode('velocity') }) : undefined
  const occlusion = lean ?? ao(depth, normal, camera)
  // roofs and balconies shade by themselves, so this only has to find corners; a wider reach leaves grain
  occlusion.radius.value = 1
  // only frames that are laid over each other smooth out the grain of few samples; any other smoothing gets all of them in every frame
  const isLayered = smoothing === 'temporal'
  occlusion.scale.value = 1.25
  occlusion.samples.value = isLayered ? config.picture.occlusionSamples : Math.max(config.picture.occlusionSamples, 16)
  occlusion.useTemporalFiltering = isLayered
  drawSomeFrames({ occlusion, lean })
  const found = occlusion.getTextureNode()
  // four samples between the pixels cover the whole pattern of the noise
  const step = vec2(2).div(screenSize)
  const calm = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => found.sample(screenUV.add(step.mul(vec2(x, y)))).r).reduce((sum, one) => sum.add(one)).mul(0.25)
  const { occlusion: strength, dullDay, snowCover } = environment.uniforms
  // without shadows, the dark at their feet is all that keeps things standing in the snow
  const deeper = strength.mul(dullDay.mul(snowCover).mul(config.dullSnow.corners).add(1))
  return { occlusion, light: mix(mix(float(1), calm, deeper).max(0), float(1), normal.a) }
}

/** Gives the finished picture the contrast and colour of a daylight photo */
function grade({ picture, environment: { uniforms } }: { picture: Node<'vec4'>; environment: Environment }) {
  // an S curve: as steep as the setting in the middle, and it never cuts off dark or light tones
  const steep = picture.rgb.mul(picture.rgb).mul(picture.rgb.mul(-2).add(3))
  const curved = mix(picture.rgb, steep, uniforms.contrast.sub(1).mul(2)).clamp()
  return vec4(mix(vec3(luminance(curved)), curved, uniforms.saturation).clamp(), 1)
}

/** Has the corners found only in every config.picture.occlusionEvery-th frame, and in the frame after a change of their size, which empties them; in every frame if the frames are not laid over each other. With config.corners.follows the frames in between move the old corners along with the picture, without it they show them where they were */
function drawSomeFrames({ occlusion, lean }: { occlusion: ReturnType<typeof ao>; lean: LeanCorners | undefined }) {
  const draw = occlusion.updateBefore.bind(occlusion)
  const drawn = { frames: 0, scale: 0, size: new Vector2() }
  const now = new Vector2()
  occlusion.updateBefore = (frame) => {
    const size = frame.renderer?.getDrawingBufferSize(now)
    const isSame = size !== undefined && size.equals(drawn.size) && occlusion.resolutionScale === drawn.scale
    const every = occlusion.useTemporalFiltering ? Math.max(config.picture.occlusionEvery, 1) : 1
    if (isSame && drawn.frames++ % every !== 0) {
      if (config.corners.follows) lean?.carry(frame)
      return undefined
    }
    if (size) drawn.size.copy(size)
    Object.assign(drawn, { scale: occlusion.resolutionScale, frames: 1 })
    return draw(frame)
  }
}
