import { MeshStandardNodeMaterial, PhysicalLightingModel, type Node } from 'three/webgpu'
import { cameraPosition, cameraViewMatrix, cos, exp, mix, mx_noise_float, normalView, output, positionViewDirection, positionWorld, reflect, sin, smoothstep, time, uniform, vec2, vec3, vec4 } from 'three/tsl'
import { config } from '../../config'
import type { Environment } from '../../environment/environment'
import { mirrorStrength } from '../../materials/mirror-scene'
import type { PondMirror } from './pond-mirror'

/** Ripples as [metres from crest to crest, radians away from the wind, share of the steepness] */
const ripples = [[1.9, 0.3, 0.3], [0.97, -0.55, 0.35], [0.53, 0.75, 0.5], [0.31, -0.2, 0.45], [0.19, 0.5, 0.3]] as const
const colours = { deep: vec3(0.021, 0.031, 0.021), silt: vec3(0.046, 0.054, 0.034), ice: vec3(0.33, 0.38, 0.38), snow: vec3(0.8, 0.83, 0.87) }

/** Dark still water that turns to dull ice in frost. What it mirrors comes from mirror-in-water.ts, and from the cube picture alone where that step is switched off */
export function createPondMaterial({ mirror, environment }: { mirror: PondMirror; environment: Environment }) {
  const { ice, temperature, snowCover, haze, weatherHaze, mist } = environment.uniforms
  const material = new MeshStandardNodeMaterial()
  material.userData.staysBare = true
  const at = positionWorld.xz
  const clouds = mx_noise_float(at.mul(0.13)).toVar()
  const spots = mx_noise_float(at.mul(0.9)).toVar()
  const frozen = smoothstep(0.3, 0.9, ice.max(smoothstep(0, 4, temperature.negate()).mul(smoothstep(0.1, 0.5, snowCover)))).toVar()
  const whitened = frozen.mul(smoothstep(0.05, 0.6, snowCover.add(spots.mul(0.25)).add(clouds.mul(0.2)))).mul(snowCover.min(1)).toVar()
  const water = mix(colours.deep, colours.silt, clouds.mul(0.5).add(0.35).clamp())
  const sheet = mix(water.mul(3), colours.ice, spots.mul(0.25).add(0.7))
  material.colorNode = mix(mix(water, sheet, frozen), colours.snow, whitened.mul(0.9))
  material.roughnessNode = mix(mix(0.07, 0.38, frozen), 0.95, whitened)
  const distance = positionWorld.sub(cameraPosition).length()
  // far away one pixel holds many ripples, which even out
  const calm = smoothstep(8, 70, distance).mul(0.65).oneMinus().mul(frozen.oneMinus())
  const slope = findSlope({ at, clouds, environment }).mul(calm)
  material.normalNode = cameraViewMatrix.transformDirection(vec3(slope.x, 1, slope.y).normalize())

  const away = distance.mul(haze.add(weatherHaze))
  const clear = exp(away.mul(away).add(distance.mul(mist).mul(0.02)).negate())
  const strength = mirrorStrength(normalView.dot(positionViewDirection).clamp()).mul(mix(1, 0.25, frozen)).mul(whitened.oneMinus()).mul(clear)
  /** 1 while the finishing steps mirror the picture itself */
  const hasStep = uniform(0).onRenderUpdate(() => (config.picture.hasOcclusion && config.water.hasMirror && config.weather.hasWetness ? 1 : 0))
  const seen = reflect(positionWorld.sub(cameraPosition).normalize(), vec3(slope.x, 1, slope.y).normalize())
  const course = vec3(seen.x, seen.y.max(0.015), seen.z).normalize()
  const own = mirror.read({ from: positionWorld, course, blur: frozen }).min(60).mul(mirror.isReady)
  material.emissiveNode = own.mul(strength).mul(hasStep.oneMinus())
  material.outputNode = vec4(output.rgb, strength.mul(hasStep).oneMinus())
  material.setupLightingModel = () => new PondLightingModel()
  return material
}

/** Slope of the surface east and south: short waves before the wind, broken up by calm and ruffled patches */
function findSlope({ at, clouds, environment: { uniforms: { wind, windDirection } } }: { at: Node<'vec2'>; clouds: Node<'float'>; environment: Environment }) {
  const bend = mx_noise_float(vec3(at.mul(0.55), time.mul(0.12))).mul(2.6).toVar()
  const steepness = wind.mul(0.0022).add(0.006).min(0.022).mul(smoothstep(-0.45, 0.4, clouds).mul(0.8).add(0.2))
  return ripples.map(([length, turn, share], index) => {
    const number = (Math.PI * 2) / length
    const heading = windDirection.add(turn)
    const way = vec2(cos(heading), sin(heading))
    const phase = at.dot(way).mul(number).sub(time.mul(Math.sqrt(9.8 * number) * 0.55)).add(bend.mul(1 + index * 0.35))
    return way.mul(cos(phase)).mul(share)
  }).reduce<Node<'vec2'>>((sum, one) => sum.add(one), vec2(0)).mul(steepness)
}

/** Keeps sun and lamps; the surroundings come from the pictures of the mirror */
class PondLightingModel extends PhysicalLightingModel {
  indirectSpecular() {}
}
