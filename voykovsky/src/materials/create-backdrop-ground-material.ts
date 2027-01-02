import { MeshStandardNodeMaterial, type Node } from 'three/webgpu'
import { cameraViewMatrix, float, Fn, mat3, max, mix, mx_noise_float, positionWorld, smoothstep, texture, vec3 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { addFarFrost } from './add-far-frost'
import type { LandMap } from './create-land-map'
import { createLawnColour } from './create-lawn-colour'
import { dullSheen } from './dull-sheen'
import { fadeIntoSky } from './fade-into-sky'
import { layFarSnow } from './lay-far-snow'
import { soaked } from './soaked'

const earthColour = vec3(0.108, 0.094, 0.07)
/** How much darker damp makes grass and soil, and how much smoother water makes them */
const [dampLawn, dampEarth, smoothed] = [0.18, 0.38, 0.75]
/** Metres beyond the area over which wide patches appear, which the detailed ground up to there does not have */
const patches = { from: 80, to: 260 }

/** Grassland beyond the mapped area in the mean colours of the lawn, without its textures; damp, rain, frost and snow change it as they change the lawns of the area */
export function createBackdropGroundMaterial({ halfX, halfZ, land, environment }: { halfX: number; halfZ: number; /** Left out where nothing is known about the land */ land?: LandMap; environment: Environment }) {
  const material = new MeshStandardNodeMaterial({ roughness: 0.95, transparent: true })
  const look = Fn(() => {
    const at = positionWorld.xz
    const beyond = max(at.x.abs().sub(halfX), at.y.abs().sub(halfZ))
    const { damp, wetness } = environment.uniforms
    const lawn = createLawnColour({ at, environment })
    const wide = mx_noise_float(at.mul(0.011)).mul(0.3).mul(smoothstep(patches.from, patches.to, beyond)).add(1)
    const grown = mix(lawn.colour.mul(damp.mul(-dampLawn).add(1)).mul(wide), earthColour.mul(damp.mul(-dampEarth).add(1)), lawn.bare)
    const dry = land ? layLand({ land, at, grown, tone: wide.mul(damp.mul(-dampLawn).add(1)) }) : grown
    const wet = config.weather.hasWetness ? wetness : float(0)
    const ground = { colour: dry.mul(mix(float(1), float(soaked.lawn), wet)).toVar(), relief: vec3(0, 1, 0).toVar(), rough: mix(float(0.95), float(0.95 * smoothed), wet).toVar(), gloss: float(config.gloss.lawn).toVar() }
    addFarFrost({ at, holds: float(0.58), ground, environment })
    if (config.weather.hasSnow) layFarSnow({ at, ground, environment })
    return mat3(ground.colour, ground.relief.normalize(), vec3(ground.rough, ground.gloss, 0))
  })().toVar()
  material.colorNode = look.mul(vec3(1, 0, 0))
  material.normalNode = cameraViewMatrix.transformDirection(look.mul(vec3(0, 1, 0)))
  const finish = look.mul(vec3(0, 0, 1)).toVar()
  material.roughnessNode = finish.x
  dullSheen({ material, gloss: finish.y })
  material.opacityNode = fadeIntoSky()
  return material
}

/** Fields, woods and yards over the grass; the colours of the picture are already multiplied by their share */
function layLand({ land, at, grown, tone }: { land: LandMap; at: Node<'vec2'>; grown: Node<'vec3'>; tone: Node<'float'> }) {
  const patch = texture(land.texture, at.div(land.reach * 2).add(0.5)).toVar()
  const grain = mx_noise_float(at.mul(1.7)).add(mx_noise_float(at.mul(0.23))).mul(0.12).add(1)
  return grown.mul(patch.a.oneMinus()).add(patch.rgb.mul(tone).mul(grain))
}
