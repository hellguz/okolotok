import { Color, MathUtils } from 'three/webgpu'
import { uniform } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'

/** Height of the sun in degrees below which only the city lights the sky, and above which daylight drowns it */
const [dark, dusk] = [-9, -5]

/** How much light lying snow gives back, to the ground around it and by way of the clouds; it follows the weather as it is now, not as it was chosen. Without snow all of it changes nothing */
export class SnowLight {
  readonly uniforms = {
    /** Share of light that open ground and roads with traffic give back in addition to bare ground */
    open: uniform(0),
    road: uniform(0),
    /** How much brighter sky and clouds are because of the snow below them */
    sky: uniform(1),
    /** The same for the light that both send down to the streets */
    skyOnThings: uniform(1),
  }
  private environment: Environment
  private bare: number

  constructor(environment: Environment) {
    this.environment = environment
    this.bare = new Color(config.bounce.ground).g
    this.update()
  }

  /** Call every frame, after the weather */
  update() {
    const { uniforms, environment: { elevation, overcast, uniforms: { snowfall } } } = this
    const { open, road, cloudBase, city, cityOnClouds, cityInSnowfall, cityOnThings } = config.snowLight
    uniforms.open.value = this.gain(open)
    uniforms.road.value = this.gain(road)
    // light goes back and forth between the snow and a closed cover, a little less often than over an endless field of it
    const byDay = (1 - this.bare * cloudBase * overcast) / (1 - (this.bare + uniforms.open.value) * cloudBase * overcast)
    const lit = Math.min(uniforms.open.value / (open[0] - this.bare), 1)
    const byNight = MathUtils.lerp(1, city * MathUtils.lerp(1, cityOnClouds, overcast) * MathUtils.lerp(1, cityInSnowfall, snowfall.value), lit)
    const day = MathUtils.smoothstep(elevation, dark, dusk)
    uniforms.sky.value = MathUtils.lerp(byNight, byDay, day)
    uniforms.skyOnThings.value = MathUtils.lerp(MathUtils.lerp(1, byNight, cityOnThings), byDay, day)
  }

  /** From fresh to old snow, and to slush by the share of it that is soaked */
  private gain([fresh, old, slush]: number[]) {
    const { snowCover, snowAge, slush: soaked } = this.environment.uniforms
    const share = MathUtils.lerp(MathUtils.lerp(fresh, old, snowAge.value), slush, soaked.value)
    return Math.max(share - this.bare, 0) * snowCover.value
  }
}
