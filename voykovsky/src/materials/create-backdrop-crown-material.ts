import { MeshStandardNodeMaterial } from 'three/webgpu'
import { cameraPosition, dot, float, instanceColor, mix, mx_noise_float, normalWorld, positionGeometry, positionWorld, smoothstep, vec3 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { fadeIntoSky } from './fade-into-sky'
import { findTreeSnow, whiten } from './find-tree-snow'

/** Brightness of a whole far crown next to the colours of its leaves */
const farTone = 0.5
/** Brown-grey of bare twigs from afar */
const twigColour = vec3(0.075, 0.064, 0.056)
/** Leaves in autumn, as seen on the nearer trees, and the most of it that a crown takes on */
const [autumnColour, mostYellow] = [vec3(0.85, 0.47, 0.05), 0.95]
/** Boughs around a bare crown and how much finer the twigs between them are */
const boughs = { count: 7, finer: 3 }

/** Tree crowns seen from afar: light tops, gaps between leaf clumps that are dark only nearby and a ragged outline, a fan of twigs without leaves, white after snow; the instance colour is that of the leaves only */
export function createBackdropCrownMaterial(environment: Environment) {
  const { uniforms } = environment
  const material = new MeshStandardNodeMaterial({ roughness: 1, transparent: true, alphaTest: 0.02 })
  const distance = positionWorld.distance(cameraPosition)
  const leaves = mx_noise_float(positionWorld.mul(3.2)).mul(smoothstep(260, 60, distance))
  const clumps = mx_noise_float(positionWorld.mul(0.9)).mul(0.6).add(leaves.mul(0.9))
  // from afar the gaps blend with sunlit leaves into the tone of the nearer trees; the haze adds the air in between
  const far = smoothstep(80, 500, distance)
  const near = clumps.add(0.85).clamp(0.3, 1.5).mul(normalWorld.y.mul(0.35).add(0.7))
  const top = normalWorld.y.mul(0.15).add(1)
  const blended = clumps.mul(0.35).add(farTone).mul(top)
  // the instance colour is laid over everything, so what is not green takes it off again
  const green = instanceColor.max(0.01)
  const twigs = twigColour.mul(clumps.mul(0.35).add(0.95)).div(green)
  // some trees turn later than others, which their own green tells
  const turned = uniforms.yellowLeaves.mul(smoothstep(0.13, 0.24, instanceColor.r).mul(0.45).add(0.55)).mul(mostYellow)
  const bareColour = mix(twigs, mix(vec3(1), autumnColour.div(green), turned).mul(mix(near, blended, far)), uniforms.leaves)
  const bare = uniforms.leaves.oneMinus()
  // white twigs blend into a pale crown, most of all at its top
  const snow = smoothstep(-1.2, 0.6, normalWorld.y.add(clumps.mul(0.6))).mul(mix(float(0.88), float(0.6), uniforms.leaves)).mul(findTreeSnow({ environment })).max(uniforms.frost.mul(bare).mul(0.45))
  material.colorNode = config.weather.hasSnow ? mix(bareColour, whiten(float(0.6)).div(green), snow) : bareColour
  const facing = dot(normalWorld, cameraPosition.sub(positionWorld).normalize()).abs()
  // bare crowns let the sky through, most of all at their rim and between their boughs, which begin together at the trunk
  const thin = smoothstep(0, 0.9, facing).mul(0.55).mul(mix(findTwigs(), float(0.62), smoothstep(200, 700, distance)))
  material.opacityNode = fadeIntoSky(1800).mul(facing.add(leaves.mul(1.3)).add(0.12).step(0)).mul(mix(float(1), thin, bare))
  return material
}

/** Share of a bare crown that twigs fill: streaks that run from its foot over its sides to the top */
function findTwigs() {
  const around = positionGeometry.xz.normalize()
  const bend = mx_noise_float(positionWorld.mul(0.5)).mul(0.5)
  const main = mx_noise_float(vec3(around.mul(boughs.count / 2), positionGeometry.y.mul(0.8).add(bend)))
  const fine = mx_noise_float(vec3(around.mul((boughs.count * boughs.finer) / 2), positionGeometry.y.mul(2.2).sub(bend)))
  return smoothstep(-0.25, 0.35, main.mul(0.6).add(fine.mul(0.7))).mul(1.15).add(0.1)
}
