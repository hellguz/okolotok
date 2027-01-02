import type { Node } from 'three/webgpu'
import { cameraPosition, float, Fn, If, int, storage, vec2, vec3, vec4 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { lampGain } from '../rendering/lamp-gain'
import { eachLamp } from '../rendering/lamp-list'
import { roadLamp, type StreetLamps } from '../rendering/street-lamps'

/** How much brighter a drop looks right before a lamp, because water passes light on rather than sending it back */
const forward = 5

/** Light of the street lamps that small drops at a place send to the eye; for lamps above doors see NearLights */
export function lightOfLamps({ place, lamps: { buffer, grid, streetCount }, environment }: { place: Node<'vec3'>; lamps: StreetLamps; environment: Environment }) {
  const { lamps } = environment.uniforms
  const numbers = storage(buffer, 'vec4').toReadOnly()
  return Fn(() => {
    const sum = vec3(0).toVar()
    If(lamps.greaterThan(0), () => {
      const cell = place.xz.add(vec2(grid.halfX, grid.halfZ)).div(grid.cell).floor().clamp(vec2(0), vec2(grid.columns - 1, grid.rows - 1))
      const near = numbers.element(int(cell.x.add(cell.y.mul(grid.columns))).add(grid.start)).toVar()
      const away = place.sub(cameraPosition).normalize().toVar()
      eachLamp({ numbers: near, run: (lamp) => {
        If(lamp.lessThan(streetCount), () => {
          const spot = vec4(numbers.element(lamp.mul(2)))
          const colour = vec4(numbers.element(lamp.mul(2).add(1))).rgb
          const ray = spot.xyz.sub(place).toVar()
          const distance = ray.length().max(0.5).toVar()
          const direction = ray.div(distance)
          const through = away.dot(direction).max(0).pow(6).mul(forward).add(0.7)
          sum.addAssign(colour.mul(lampGain({ down: direction.y, distance, radius: spot.w })).mul(through).mul(roadLamp).div(distance.mul(distance).max(4)))
        })
      } })
    })
    return sum.mul(float(lamps))
  })()
}
