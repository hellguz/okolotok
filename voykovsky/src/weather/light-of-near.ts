import type { Node } from 'three/webgpu'
import { cameraPosition, Fn, If, Loop, smoothstep, uniformArray, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import type { NearLights } from './near-lights'

/** How much brighter a drop looks right before a light, as for street lamps, and metres that a light reaches */
const forward = 3
const reach = 9

/** Light of door lamps and shop windows that small drops at a place send to the eye */
export function lightOfNear({ place, nearLights, environment }: { place: Node<'vec3'>; nearLights: NearLights; environment: Environment }) {
  const { lamps } = environment.uniforms
  const places = uniformArray<'vec4'>(nearLights.places, 'vec4')
  const colours = uniformArray<'vec4'>(nearLights.colours, 'vec4')
  return Fn(() => {
    const sum = vec3(0).toVar()
    If(lamps.greaterThan(0), () => {
      const away = place.sub(cameraPosition).normalize().toVar()
      Loop(nearLights.places.length, ({ i }) => {
        const ray = places.element(i).xyz.sub(place).toVar()
        const distance = ray.length().max(0.3).toVar()
        const through = away.dot(ray.div(distance)).max(0).pow(6).mul(forward).add(0.7)
        sum.addAssign(colours.element(i).xyz.mul(through).mul(smoothstep(reach, reach * 0.4, distance)).div(distance.mul(distance).add(1.5)))
      })
    })
    return sum.mul(lamps)
  })()
}
