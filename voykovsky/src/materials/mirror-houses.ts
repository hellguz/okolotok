import { Color, type Node } from 'three/webgpu'
import { float, floor, fract, hash, max, mix, positionWorld, smoothstep, step, uniform, vec3 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'

/** Metres to the houses across the street, the length of one, and the height that shades their foot when the sun is low */
const [across, houseLength, ownHeight] = [24, 19, 14]
/** Width and height of the wall around one window */
const windowGrid = 2.9

/** Guessed houses across the street as a pane sees them, for each pane at its own place: cover is 1 where one stands in the mirrored direction, and light is what the sun gives its front. out and right are the axes of the wall that holds the pane; near is 0 where single windows would flicker */
export function mirrorHouses({ direction, out, right, near, environment }: { direction: Node<'vec3'>; out: Node<'vec3'>; right: Node<'vec3'>; near: Node<'float'>; environment: Environment }) {
  const { sunDirection, sunLight } = environment.uniforms
  const way = float(across).div(max(direction.dot(out), 0.05))
  const along = positionWorld.add(direction.mul(way)).dot(right).toVar()
  const height = positionWorld.y.add(direction.y.mul(way)).toVar()
  // each side of each street has its own row of houses
  const row = floor(out.x.mul(3).add(out.z.mul(7)).add(20.5)).mul(131).add(floor(positionWorld.dot(out).div(40)).mul(17))
  const house = floor(along.div(houseLength)).add(row).add(9000).toVar()
  const [stands, tall, tone] = [hash(house), hash(house.add(0.5)), hash(house.add(0.25))]
  const roof = tall.mul(8).add(8)
  const cover = step(0.3, stands).mul(smoothstep(roof.add(0.25), roof.sub(0.25), height)).toVar()

  const facing = out.negate().dot(sunDirection).max(0)
  const shadow = float(ownHeight).sub(sunDirection.y.max(0).mul(across).div(max(facing, 0.05)))
  const sun = facing.mul(smoothstep(shadow.sub(0.6), shadow.add(0.6), height)).div(Math.PI)
  const paint = mix(vec3(1.15, 1.08, 0.95), vec3(1.05, 0.72, 0.5), tone).mul(uniform(new Color(config.bounce.facades)))
  const [column, level] = [along, height].map((metres) => fract(metres.div(windowGrid)).sub(0.5).abs())
  const isWindow = smoothstep(0.24, 0.2, column).mul(smoothstep(0.31, 0.27, level))
  // seen at a flat angle, the least bend of a pane would tear a row of windows apart
  const clear = near.mul(smoothstep(0.15, 0.5, direction.dot(out)))
  const front = mix(float(0.78), isWindow.mul(-0.6).add(0.95), clear)
  return { cover, light: sunLight.mul(paint).mul(sun).mul(front) }
}
