import { Color, type WebGPURenderer } from 'three/webgpu'
import { config } from '../config'
import type { Environment, LightWork } from '../environment/environment'
import { CloudDome } from './cloud-dome'
import type { AmbientLight } from './create-ambient-light'
import { createSky } from './create-sky'
import { DayAlbum, disposeKey, type LightKey } from './day-album'
import { SkyProbe } from './sky-probe'
import { SkyReflections } from './sky-reflections'

/**
 * Clouds, reflections and sunny ground, the light that takes too long to work out within a frame.
 * While nothing else happens it is made for some hours of the day; any other hour is mixed from its neighbours in the frame that shows it.
 */
export class DayLight implements LightWork {
  readonly clouds: CloudDome
  readonly probe: SkyProbe
  readonly reflections: SkyReflections
  private environment: Environment
  private mirroredSky: ReturnType<typeof createSky>
  private ambient: AmbientLight | undefined = undefined
  private album = new DayAlbum()
  /** Light of exactly the sun last prepared */
  private exact: LightKey | undefined = undefined
  private filling: Generator<void> | undefined = undefined
  private fillingHour: number | undefined = undefined
  /** Frames to wait before the next piece of an hour that only refines the album */
  private rest = 0
  /** Share of ground in what the probe sees */
  private groundShares: Color[] | undefined = undefined
  /** What the album was made for, and the same for its parts; empty while it is being made */
  private lookKept = ''
  private seasonKept = ''
  private cloudsKept = ''
  private shown = ''

  constructor({ renderer, environment, cloudNoise, clearSkies }: { renderer: WebGPURenderer; environment: Environment; cloudNoise: Uint8Array<ArrayBuffer>; clearSkies: Float32Array }) {
    this.environment = environment
    this.clouds = new CloudDome({ renderer, environment, noise: cloudNoise, clearSkies })
    this.mirroredSky = createSky({ environment, clouds: this.clouds, hasSun: false })
    this.reflections = new SkyReflections({ renderer, sky: this.mirroredSky })
    this.probe = new SkyProbe({ renderer, surroundings: this.reflections.captured })
  }

  /** Call once: the light on the ground reads the reflections, so it is made after them */
  attach(ambient: AmbientLight) {
    this.ambient = ambient
  }

  isReady() {
    return this.find() !== undefined
  }

  /** Makes the light of exactly this hour, a piece per frame, and starts a new album when date or sky are others */
  *prepare(): Generator<void> {
    this.filling?.return(undefined)
    this.filling = undefined
    this.fillingHour = undefined
    const { settings } = this.environment
    const look = this.lookNow()
    if (look !== this.lookKept) {
      this.lookKept = ''
      const season = [settings.month, settings.day, settings.leaves].join()
      if (season !== this.seasonKept) this.lightGround().followSeason()
      this.seasonKept = season
      const clouds = [settings.cloudCover, settings.cloudDensity].join()
      if (clouds !== this.cloudsKept) yield* this.clouds.march()
      this.cloudsKept = clouds
    }
    if (!this.groundShares) {
      this.reflections.captureGround()
      this.groundShares = yield* this.probe.read(this.environment.sunDirection.clone())
    }
    const key = yield* this.makeKey()
    if (this.exact) disposeKey(this.exact)
    this.exact = key
    if (look !== this.lookKept) this.album.plan(settings)
    this.lookKept = look
  }

  /** Has the clouds and all kept light made again from what the config says now, when the environment next changes; the sky before is shown until then */
  forget() {
    this.filling?.return(undefined)
    this.filling = undefined
    this.fillingHour = undefined
    this.lookKept = ''
    this.cloudsKept = ''
    this.shown = ''
  }

  /** Shows the light of the environment in this frame; false when it was already there */
  show() {
    const now = [this.sunNow(), this.lookNow()].join('|')
    if (now === this.shown) return false
    const found = this.find()
    if (!found || !this.groundShares) throw new Error('The light has to be prepared before it is shown')
    const { from, to, share } = found
    this.shown = now
    // eyes see ratios, so dusk falls evenly when brightness is mixed as a power
    const light = from.light ** (1 - share) * to.light ** share
    const weights = [((1 - share) * light) / from.light, (share * light) / to.light]
    const shades = [from.shade, to.shade]
    this.clouds.light({ shades, share, isMirrored: true })
    this.clouds.light({ shades, share, isMirrored: false })
    // bare ground; what snow adds comes in create-ambient-light.ts
    const ground = mixColours({ from: from.colours[0], to: to.colours[0], weights }).multiply(new Color(config.bounce.ground))
    this.reflections.show({ pictures: [from.reflection, to.reflection], weights, ground })
    for (const [i, colour] of this.probe.colours.entries()) colour.copy(mixColours({ from: from.colours[i], to: to.colours[i], weights })).add(ground.clone().multiply(this.groundShares[i]))
    this.lightGround().showSun({ from: from.sunny, to: to.sunny, share })
    return true
  }

  /** Adds a piece to the album; call it in frames without other work */
  fill() {
    const { environment, album } = this
    const { settings } = environment
    if (settings.manualSun || this.lookKept !== this.lookNow()) return
    const next = album.next(settings.hour)
    if (!next) return
    if ((next.isSpare || config.change.restsAlways) && this.rest-- > 0) return
    this.rest = config.change.rest
    const hour = this.fillingHour ?? next.hour
    this.fillingHour = hour
    this.filling ??= this.addToAlbum(hour)
    const { filling } = this
    if (!environment.under({ settings: { ...settings, hour }, work: () => filling.next().done })) return
    this.filling = undefined
    this.fillingHour = undefined
  }

  /** Hours of the day that can be shown at once, for the checking scripts */
  get progress() {
    return this.album.progress
  }

  private *addToAlbum(hour: number): Generator<void> {
    this.album.add({ hour, key: yield* this.makeKey() })
  }

  private *makeKey(): Generator<void, LightKey> {
    const { clouds, environment } = this
    const sun = environment.sunDirection.clone()
    const shade = yield* clouds.shade()
    let reflection: LightKey['reflection'] | undefined
    let isDone = false
    try {
      // the picture for reflections is only borrowed: nothing reads it again before it is drawn anew
      clouds.light({ shades: [shade, shade], share: 0, isMirrored: true })
      reflection = this.reflections.capture()
      const colours = yield* this.probe.read(sun)
      const sunny = yield* this.lightGround().findSun()
      isDone = true
      const { r, g, b } = colours[0]
      return { sun: sun.toArray().join(), shade, reflection, colours, light: Math.max(r * 0.2126 + g * 0.7152 + b * 0.0722, 1e-6), sunny }
    } finally {
      // given up half way
      if (!isDone) shade?.dispose()
      if (!isDone) reflection?.dispose()
    }
  }

  private find() {
    if (this.lookKept !== this.lookNow() || !this.groundShares) return undefined
    const { exact, environment: { settings } } = this
    if (exact?.sun === this.sunNow()) return { from: exact, to: exact, share: 0 }
    return settings.manualSun ? undefined : this.album.around(settings.hour)
  }

  private lightGround() {
    if (!this.ambient) throw new Error('attach() has to come first')
    return this.ambient
  }

  private sunNow() {
    return this.environment.sunDirection.toArray().join()
  }

  /** Everything but the sun that the kept light depends on */
  private lookNow() {
    const { month, day, leaves, cloudCover, cloudDensity, sunStrength, skyStrength } = this.environment.settings
    return [month, day, leaves, cloudCover, cloudDensity, sunStrength, skyStrength].join()
  }
}

function mixColours({ from, to, weights: [before, after] }: { from: Color; to: Color; weights: number[] }) {
  return new Color(from.r * before + to.r * after, from.g * before + to.g * after, from.b * before + to.b * after)
}
