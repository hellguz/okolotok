import { Color, MathUtils, Vector4, type Vector3 } from 'three/webgpu'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { roadLamp } from '../rendering/street-lamps'
import { joinFronts } from '../signs/join-fronts'
import type { Entrance } from '../world/facade-job'
import type { SignWall } from '../world/sign-wall'

/** Lights that shine on the rain at once, metres from the walker within which they do, and seconds between two searches */
const count = 5
const reach = 26
const pause = 0.5
/** Shop windows: colour, strength of a whole piece, metres along the wall that one light stands for, metres out from the wall and below the shop sign */
const shop = { colour: new Color('#fff0d8'), power: 3, piece: 4.5, out: 0.4, below: 1.3 }
/** Hour at which shops open */
const opening = 7

interface NearLight { x: number; y: number; z: number; colour: Color; power: number; until: number; distance: number }

/** Door lamps and open shop windows near the walker, the few nearest at a time; every drop looks at these only */
export class NearLights {
  /** Place, and red, green and blue light of each; none is black */
  readonly places = Array.from({ length: count }, () => new Vector4())
  readonly colours = Array.from({ length: count }, () => new Vector4())
  private readonly environment: Environment
  private readonly all: NearLight[]
  private readonly nearest: (NearLight | undefined)[] = Array.from({ length: count }, () => undefined)
  private untilSearch = 0

  constructor({ environment, entrances, signWalls, heightAt }: { environment: Environment; entrances: Entrance[]; signWalls: Map<string, SignWall>; heightAt: (spot: { x: number; z: number }) => number }) {
    this.environment = environment
    const doors = entrances.map(({ x, z, height, colour }) => ({ x, y: heightAt({ x, z }) + height, z, colour, power: config.lamps.entrancePower * roadLamp, until: 24, distance: 0 }))
    this.all = [...doors, ...[...signWalls.values()].flatMap(lightWindows)]
  }

  /** ahead is the direction of view */
  update({ position, ahead, seconds }: { position: Vector3; ahead: Vector3; seconds: number }) {
    if (this.environment.uniforms.lamps.value <= 0) return
    this.untilSearch -= seconds
    if (this.untilSearch <= 0) this.search({ x: position.x + ahead.x * 5, z: position.z + ahead.z * 5 })
    for (const [i, light] of this.nearest.entries()) {
      if (!light) {
        this.colours[i].set(0, 0, 0, 0)
        continue
      }
      // fades in from afar, so that none jumps on
      const power = light.power * MathUtils.smoothstep(reach - Math.hypot(light.x - position.x, light.z - position.z), 0, 10)
      this.places[i].set(light.x, light.y, light.z, 0)
      this.colours[i].set(light.colour.r * power, light.colour.g * power, light.colour.b * power, 0)
    }
  }

  private search({ x, z }: { x: number; z: number }) {
    this.untilSearch = pause
    const { nearest } = this
    const { hour } = this.environment.settings
    nearest.fill(undefined)
    for (const light of this.all) {
      light.distance = Math.hypot(light.x - x, light.z - z)
      if (light.distance > reach || !(light.until >= 24 || (hour < light.until && hour > opening))) continue
      const place = nearest.findIndex((one) => !one || one.distance > light.distance)
      if (place < 0) continue
      nearest.copyWithin(place + 1, place)
      nearest[place] = light
    }
  }
}

/** Lights in front of the open shops of a wall */
function lightWindows(wall: SignWall): NearLight[] {
  return joinFronts(wall).flatMap(({ u0, u1, until }) => {
    const pieces = Math.max(1, Math.round((u1 - u0) / shop.piece))
    return Array.from({ length: pieces }, (_, i) => {
      const { x, y, z } = wall.face.point(u0 + ((i + 0.5) / pieces) * (u1 - u0), wall.bandLow - shop.below, shop.out)
      return { x, y, z, colour: shop.colour, power: shop.power, until, distance: 0 }
    })
  })
}
