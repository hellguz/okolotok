import { DoubleSide, MeshStandardNodeMaterial } from 'three/webgpu'
import { attribute, cameraPosition, cameraViewMatrix, cross, float, Fn, max, mix, mrt, normalLocal, positionLocal, positionPrevious, smoothstep, uv, varyingProperty, vec3, vec4 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { findPixelSize } from './find-pixel-size'
import { linePixel } from './line-pixel'
import { rimeColour } from './find-rime'

/** How far the edges of a wire turn away from the camera */
const round = 0.8
/** Metres by which hoar frost thickens a wire on each side, and how much of it frost whitens */
const hoar = { width: 0.004, most: 0.9 }

/** Overhead wires from MeshBuilder.line: they face the camera and never get thinner than a drawn pixel, because less would come and go from frame to frame and fade to a faint veil */
export function createCableMaterial({ environment }: { environment: Environment }) {
  const material = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 0.7 })
  const facing = varyingProperty('vec3', 'cableFacing')
  const aside = varyingProperty('vec3', 'cableAside')
  const rime = config.weather.hasSnow ? smoothstep(0.15, 0.8, environment.uniforms.frost) : float(0)
  const { x: side, y: radius } = uv()
  const widen = Fn(() => {
    const towards = cameraPosition.sub(positionLocal).normalize().toVar()
    const across = cross(normalLocal, towards).normalize().toVar()
    const half = max(radius.add(rime.mul(hoar.width)), findPixelSize(positionLocal).mul(linePixel).mul(config.thinLines.leastPixels / 2))
    facing.assign(cameraViewMatrix.transformDirection(towards))
    aside.assign(cameraViewMatrix.transformDirection(across).mul(side))
    const place = positionLocal.add(across.mul(side).mul(half)).toVar()
    positionPrevious.assign(place)
    return place
  })
  material.positionNode = widen()
  material.colorNode = mix(attribute<'vec3'>('color', 'vec3'), rimeColour, rime.mul(hoar.most))
  material.normalNode = facing.add(aside.mul(round)).normalize()
  // the sky behind a wire has no corners that could darken it
  material.mrtNode = mrt({ normal: vec4(vec3(0, 0, 1), 1) })
  return material
}
