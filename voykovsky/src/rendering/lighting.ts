import { DirectionalLight, MathUtils, type Node, type Object3D, type Scene, type Sprite, Vector3, type WebGPURenderer } from 'three/webgpu'
import { cameraPosition, densityFogFactor, exp, Fn, fog, If, mix, positionWorld, sin, smoothstep, time, uniform, varying, vec2 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { findPollenHaze } from '../litter/find-pollen-haze'
import type { Area } from '../world/area'
import type { Entrance } from '../world/facade-job'
import type { Traces } from '../world/traces'
import { CachedShadowNode } from './cached-shadow-node'
import { colourLamps } from './colour-lamps'
import { createAmbientLight, type AmbientLight } from './create-ambient-light'
import { createGroundMist } from './create-ground-mist'
import { createLampHalos } from './create-lamp-halos'
import { createSky } from './create-sky'
import { DayLight } from './day-light'
import { EyeAdaptation } from './eye-adaptation'
import { findShortcuts } from './find-shortcuts'
import { LampShadows } from './lamp-shadows'
import { LampStreaks } from './lamp-streaks'
import type { LampPlan } from './plan-lamps'
import type { SkyProbe } from './sky-probe'
import { SnowLight } from './snow-light'
import { StreetLamps } from './street-lamps'
import { StreetLampsNode } from './street-lamps-node'

type Sky = ReturnType<typeof createSky>

/** Snowfall times wind from which snow drifts and at which it drifts most, metres of its height, metres per second, and how much it hides */
const veil = { from: 2, full: 8, height: 0.8, speed: 7, most: 0.75 }
const eyeHeight = 1.7

/** Sun, sky, light from the surroundings, street lamps and haze; all of it follows the environment */
export class Lighting {
  readonly shadows: CachedShadowNode
  readonly eyes: EyeAdaptation
  private environment: Environment
  private sun = new DirectionalLight()
  readonly lamps = new StreetLamps()
  readonly lampShadows: LampShadows
  private halos: Sprite
  readonly streaks: LampStreaks
  private sky: Sky
  /** Clouds, reflections and sunny ground */
  readonly day: DayLight
  private ambient: AmbientLight
  private haze: ReturnType<typeof createHaze>
  private snowLight: SnowLight
  private refreshing = Promise.resolve()
  private shadowsSeen = ''

  /** Call refresh() once and wait for it before the first picture */
  constructor({ renderer, scene, area, lampPlan, traces, environment, cloudNoise, clearSkies, findRoads }: { renderer: WebGPURenderer; scene: Scene; area: Area; lampPlan: LampPlan; traces: Traces; environment: Environment; cloudNoise: Uint8Array<ArrayBuffer>; clearSkies: Float32Array; findRoads: (grid: { columns: number; rows: number }) => Float32Array }) {
    this.environment = environment
    this.day = new DayLight({ renderer, environment, cloudNoise, clearSkies })
    this.snowLight = new SnowLight(environment)
    this.sky = createSky({ environment, clouds: this.day.clouds, hasSun: true, gain: this.snowLight.uniforms.sky })
    this.lamps.place({ plan: lampPlan, environment })
    this.ambient = createAmbientLight({ area, surroundings: this.day.reflections.shown, skyAbove: this.day.probe.colours[0], lamps: this.lamps, traces, environment, snowLight: this.snowLight, findRoads })
    this.day.attach(this.ambient)
    this.haze = createHaze({ environment, snowLight: this.snowLight })
    scene.environmentNode = this.ambient.node
    scene.fogNode = this.haze.node
    this.sinkSky()

    this.sun.castShadow = true
    const { reaches, mapSizes } = config.shadow
    this.shadows = new CachedShadowNode({ sun: this.sun, environment, reaches, mapSizes })
    this.sun.shadow.shadowNode = this.shadows
    StreetLamps.registerNode(StreetLampsNode)
    this.lampShadows = new LampShadows({ renderer, scene, lamps: this.lamps, environment })
    this.halos = createLampHalos({ area, buffer: this.lamps.buffer, environment })
    this.streaks = new LampStreaks({ area, buffer: this.lamps.buffer, environment })
    scene.add(this.sky.mesh, this.sun, this.sun.target, this.lamps, this.halos)
    this.eyes = new EyeAdaptation({ renderer, environment, probe: this.day.probe, lightAhead: this.ambient.lightAhead, lampLightAt: (position) => this.lamps.lightAt(position) })
    environment.beforeChange(this.day)
    environment.onChange(() => this.show())
  }

  /** Call once after the buildings are made, whose doors have lamps of their own */
  spreadLamplight(entrances: Entrance[]) {
    this.ambient.spreadLamplight(entrances)
  }

  /** Call once after the street is made: its lamps glow in the colour of their light */
  colourLamps({ street, lamps, area }: { street: Object3D; lamps: Area['lamps']; area: Area }) {
    colourLamps({ street, lamps, area, buffer: this.lamps.buffer })
  }

  /** What surfaces and water reflect */
  get reflection() {
    return { texture: this.day.reflections.shown }
  }

  /** Brings everything in line with the environment, skipping what has not changed */
  refresh() {
    this.refreshing = this.refreshing.then(async () => {
      const work = this.day.prepare()
      while (!work.next().done) await new Promise((resolve) => setTimeout(resolve))
      this.show()
    })
    return this.refreshing
  }

  /** Shows the environment in one frame */
  private show() {
    const { sunDirection, sunLight, settings, uniforms } = this.environment
    this.sun.color.copy(sunLight)
    // the light shines from here towards its target in the middle of the area
    this.sun.position.copy(sunDirection)
    this.halos.visible = uniforms.lamps.value > 0
    this.shadows.soften(settings.shadowSoftness)
    if (sunDirection.y > 0) this.turnShadows()
    if (this.day.show()) {
      this.sky.update()
      this.haze.follow(this.day.probe)
    }
    this.eyes.jump()
  }

  /** Gives the sun shadows the numbers of pixels of the config and draws them again */
  resizeShadows() {
    this.shadows.resize(config.shadow.mapSizes)
    this.shadows.soften(this.environment.settings.shadowSoftness)
    this.redrawShadowsInTurns()
  }

  /** The same as redrawShadows(), one map of the sun per frame: each shows what it held until its turn comes */
  redrawShadowsInTurns() {
    this.lampShadows.redraw()
    if (this.environment.sunDirection.y > 0) this.shadows.turnSlowly(this.environment.sunDirection)
  }

  /** Call when something that casts shadows has changed */
  redrawShadows() {
    this.lampShadows.redraw()
    if (this.environment.sunDirection.y > 0) this.shadows.turn(this.environment.sunDirection)
  }

  /** Call every frame before rendering */
  follow({ position, ahead, seconds }: { position: Vector3; ahead: Vector3; seconds: number }) {
    if (this.environment.sunDirection.y > 0 || this.shadows.isBusy) this.shadows.follow(position)
    this.lampShadows.follow(position)
    this.snowLight.update()
    this.eyes.update({ position, ahead, seconds })
    // a frame that shows a change has enough to do
    if (!this.environment.isBusy && !this.shadows.isBusy) this.day.fill()
  }

  /** In a snowstorm and in fog the sky goes under too, in mist only what is low above the horizon */
  private sinkSky() {
    const { colour, mist } = this.haze
    const { weatherHaze, lowSky } = this.environment.uniforms
    // where the land ends there is haze below the horizon, not the lowest line of the sky drawn out
    const below = smoothstep(0.012, -0.045, positionWorld.sub(cameraPosition).normalize().y).mul(lowSky).mul(0.8)
    const sunk = mix(this.sky.colour, colour, smoothstep(0.002, 0.02, weatherHaze).mul(0.92).max(below))
    this.sky.mesh.material.colorNode = mix(sunk, mist.colour.add(mist.glow), mist.overSky)
  }

  /** Only the date and the choice of leaves change the crowns, and then every shadow is another one */
  private turnShadows() {
    const { sunDirection, settings } = this.environment
    const season = [settings.month, settings.day, settings.leaves].join()
    const now = [season, ...sunDirection.toArray()].join()
    if (now === this.shadowsSeen) return
    const isSameSeason = this.shadowsSeen.startsWith(`${season},`)
    this.shadowsSeen = now
    if (isSameSeason) this.shadows.turnAtOnce({ direction: sunDirection, most: config.change.shadowLag * MathUtils.DEG2RAD })
    else this.shadows.turn(sunDirection)
  }
}

/** Air between the walker and distant houses, in the colour of the sky above the horizon behind them */
function createHaze({ environment, snowLight }: { environment: Environment; snowLight: SnowLight }) {
  const { haze, weatherHaze, sunHeading, snowfall, wind } = environment.uniforms
  const horizon = [0, 1, 2, 3, 4].map(() => uniform(new Vector3()))
  // steps of 45 degrees away from the sun
  const turn = positionWorld.sub(cameraPosition).xz.normalize().dot(vec2(sunHeading)).clamp(-1, 1).acos().div(Math.PI / 4)
  // a low sun makes the five colours so different that straight steps between them would show as edges
  const softness = uniform(0)
  const colour = horizon.slice(1).reduce<Node<'vec3'>>((nearer, side, i) => mix(nearer, side, soften({ share: turn.sub(i).clamp(), softness })), horizon[0]).mul(snowLight.uniforms.sky)
  const mist = createGroundMist({ environment, horizon: colour })
  const pollen = findPollenHaze({ environment, turn })
  const clear = addVeils({ storm: snowfall.mul(wind), clear: densityFogFactor(haze.add(weatherHaze).add(pollen.density)).oneMinus() })
  return {
    colour,
    mist,
    node: fog(passHaze(mist.colour.mul(pollen.tint).add(mist.glow)), passHaze(clear.mul(mist.share).oneMinus())),
    follow: ({ colours }: SkyProbe) => {
      mist.follow(colours[0])
      softness.value = environment.lowSun
      horizon.forEach((side, i) => side.value.setFromColor(colours[i + 1]).multiply(tintHaze({ side: i, environment, glare: findGlare(colours) })))
    },
  }
}

/** Haze changes slowly, so materials with small triangles may work it out once per corner */
function passHaze<Type extends 'vec3' | 'float'>(haze: Node<Type>) {
  return Fn((builder) => (findShortcuts(builder).hasCornerHaze ? varying(haze) : haze))()
}

/** Straight step at softness 0, one without corners at 1 */
function soften({ share, softness }: { share: Node<'float'>; softness: Node<'float'> }) {
  return mix(share, smoothstep(0, 1, share), softness)
}

/** Haze is golden towards a low sun, where the glow of the sun itself is left out of it, and bluish away from it; at noon it keeps the colour of the sky */
function tintHaze({ side, environment: { lowSun, dimsSky }, glare }: { side: number; environment: Environment; glare: number }) {
  const { haze } = config.sun
  const tint = new Vector3(1, 1, 1).lerp(new Vector3().fromArray(haze.colours[side]), lowSun)
  if (side > 0) return tint
  return tint.multiplyScalar(1 - Math.max(1 - haze.mostGlare / glare, 0) * dimsSky)
}

/** Brightness of the horizon below the sun next to that 45 degrees beside it */
function findGlare([, front, beside]: SkyProbe['colours']) {
  return Math.max(front.r, front.g, front.b, 1e-6) / Math.max(beside.r, beside.g, beside.b, 1e-6)
}

/** Share of light that also comes through the snow that a storm drives along the ground in long veils */
function addVeils({ storm, clear }: { storm: Node<'float'>; clear: Node<'float'> }) {
  return Fn(() => {
    const share = clear.toVar()
    If(storm.greaterThan(veil.from), () => {
      const distance = positionWorld.sub(cameraPosition).length()
      const low = exp(positionWorld.y.sub(cameraPosition.y).add(eyeHeight).max(0).div(-veil.height))
      const [along, across] = [positionWorld.x.sub(time.mul(veil.speed)).toVar(), positionWorld.z.toVar()]
      const bent = across.add(sin(along.mul(0.21)).mul(1.8)).add(sin(along.mul(0.063).add(across.mul(0.11))).mul(3))
      const strands = sin(bent.mul(1.35).add(sin(along.mul(0.34)).mul(0.9))).mul(0.5).add(sin(bent.mul(0.47).add(along.mul(0.16))).mul(0.5))
      const thick = smoothstep(-0.25, 0.85, strands).mul(low).mul(smoothstep(2, 14, distance)).mul(smoothstep(veil.from, veil.full, storm))
      share.mulAssign(thick.mul(-veil.most).add(1))
    })
    return share
  })()
}
