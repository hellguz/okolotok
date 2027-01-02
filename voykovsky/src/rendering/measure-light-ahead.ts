import { MathUtils, type Vector3 } from 'three/webgpu'
import { config } from '../config'
import type { Area } from '../world/area'
import type { Surroundings } from './surroundings'

/** Directions beside the line of sight, in radians, and the half height of the picture that counts */
const fan = [-0.42, -0.21, 0, 0.21, 0.42]
const halfView = 0.47
/** Metres up to which houses and ground count */
const farthest = 90
/** Above this height roofs hide nothing any more */
const roofTop = 30
/** Sky light on a wall against level ground, and the share of sunlight on open ground that comes back to a shaded wall */
const skyOnWalls = 0.6
const returned = 0.12
/** Light on the crowns in view against the ground below them */
const onCrowns = 0.6

export interface LightAhead { area: Area; around: Surroundings; position: Vector3; ahead: Vector3; toSun: Vector3; sun: number; sky: number }

/** Mean light on the ground and houses in view, weighed by how much of the picture they fill, as a camera measures it; sun is the light on a surface facing it, sky the light on open level ground */
export function measureLightAhead({ ahead, ...scene }: LightAhead) {
  const heading = Math.atan2(ahead.z, ahead.x)
  let [sum, total] = [0, 0]
  for (const turn of fan) {
    const { light, weight } = look({ ...scene, x: Math.cos(heading + turn), z: Math.sin(heading + turn) })
    sum += light
    total += weight
  }
  const open = scene.sky + scene.sun * Math.max(scene.toSun.y, 0)
  const height = scene.position.y - around(scene).ground
  return MathUtils.lerp(sum / total, open, MathUtils.smoothstep(height, roofTop / 2, roofTop))
}

/** Follows one direction over the ground to the first house */
function look({ area, around: grid, position, toSun, sun, sky, x, z }: Omit<LightAhead, 'ahead'> & { x: number; z: number }) {
  const { cell } = grid
  const start = grid.at({ x: position.x, z: position.z })
  const eye = Math.max(position.y - start.ground, 1)
  let [light, weight, last, shadiest] = [0, 0, start, start]
  for (let distance = cell / 2; distance < farthest; distance += cell) {
    const spot = { x: position.x + x * distance, z: position.z + z * distance }
    if (Math.abs(spot.x) > area.halfX || Math.abs(spot.z) > area.halfZ) break
    const here = grid.at(spot)
    if (here.roof > 0 && distance > cell) {
      const { x: outX, z: outZ } = grid.wallNormal(spot)
      const facing = Math.max(outX * toSun.x + outZ * toSun.z, 0)
      const reached = facing > 0 ? grid.sunAbove({ index: last.index, height: Math.min(here.roof / 2, 10), sun: toSun }) : 0
      const seen = (Math.min(Math.atan(Math.max(here.roof - eye, 0) / distance), halfView) + Math.min(Math.atan(eye / distance), halfView)) * config.adaptation.walls
      light += seen * (sky * skyOnWalls * last.open * last.leafy + sun * (facing * reached + returned * last.sunny))
      weight += seen
      break
    }
    if (here.roof === 0) {
      const seen = Math.min(Math.atan(eye / Math.max(distance - cell / 2, 0.1)), halfView) - Math.min(Math.atan(eye / (distance + cell / 2)), halfView)
      const uncovered = position.y < here.bridgeHeight ? 1 - here.bridgeCover * 0.93 : 1
      light += seen * (sky * here.open * here.leafy + sun * Math.max(toSun.y, 0) * here.sunny) * uncovered
      weight += seen
      last = here
      if (here.leafy < shadiest.leafy) shadiest = here
    }
  }
  // crowns hide the sky and the houses behind them
  const crowns = (1 - shadiest.leafy) * halfView
  light += crowns * onCrowns * shadiest.leafy * (sky * shadiest.open + sun * Math.max(toSun.y, 0) * shadiest.sunny)
  weight += crowns
  return weight > 0 ? { light, weight } : { light: sky * start.open, weight: 1 }
}

function around({ around: grid, position }: Pick<LightAhead, 'around' | 'position'>) {
  return grid.at({ x: position.x, z: position.z })
}
