import { MeshStandardNodeMaterial, type DataTexture } from 'three/webgpu'
import { attribute, float, mix, mx_noise_float, positionWorld, step, texture, uv, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'

/** Radiance of a white sign at full brightness */
const signLight = 0.3

/** One paint for boards, letters, awnings and frames: the vertex colour is the paint, uv holds the light at night and the surface (0 paint, 1 metal, 2 cloth, 3 smooth plastic). With an atlas it covers only the letters in it, uv is the place there and the light comes with the vertices as glow */
export function createSignPaint({ environment, atlas }: { environment: Environment; atlas?: DataTexture }) {
  const colour = attribute<'vec3'>('color', 'vec3')
  const glow = atlas ? attribute<'float'>('glow', 'float') : uv().x
  const material = new MeshStandardNodeMaterial(atlas ? { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 } : {})
  // dust gathers in clouds and runs down in streaks
  const { x, y, z } = positionWorld
  const clouds = mx_noise_float(positionWorld.mul(1.7))
  const streaks = mx_noise_float(vec3(x.add(z).mul(9), y.mul(0.8), x.sub(z).mul(9)))
  const dust = clouds.mul(0.5).add(streaks.mul(0.5)).add(0.35).clamp(0, 1)
  material.colorNode = mix(colour, colour.mul(0.72).add(vec3(0.05, 0.046, 0.04)), dust.mul(0.45))
  material.emissiveNode = colour.mul(glow).mul(environment.uniforms.lamps).mul(signLight).mul(dust.mul(-0.25).add(1))
  if (atlas) {
    material.opacityNode = texture(atlas).r
    material.roughnessNode = float(0.5)
    return material
  }
  const surface = uv().y
  const [isMetal, isCloth, isSmooth] = [1, 2, 3].map((value) => step(surface.sub(value).abs(), 0.5))
  material.roughnessNode = float(0.55).sub(isMetal.mul(0.12)).add(isCloth.mul(0.38)).sub(isSmooth.mul(0.25)).add(dust.mul(0.15))
  material.metalnessNode = isMetal.mul(0.55)
  return material
}
