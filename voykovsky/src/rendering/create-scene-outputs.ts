import { luminance, mrt, normalView, normalWorld, output, vec3, vec4, velocity } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { moveVelocityToCorners } from './move-velocity-to-corners'
import { writesNormals } from './scene-normals'
import { sunlit } from './sunlit'

/** What every material draws besides its colour. All chains share one of these, because another one would compile the whole scene again */
export function createSceneOutputs(environment: Environment) {
  if (config.picture.velocityByCorner) moveVelocityToCorners()
  return writesNormals() ? mrt({ output, normal: vec4(normalView, sunShare(environment)), velocity }) : mrt({ output, velocity })
}

/** Share of the light on the drawn point that comes straight from the sun */
function sunShare({ uniforms: { sunLight, sunDirection } }: Environment) {
  const direct = sunlit.mul(normalWorld.dot(vec3(sunDirection)).max(0)).mul(luminance(sunLight)).div(Math.PI)
  return direct.div(direct.add(0.5))
}
