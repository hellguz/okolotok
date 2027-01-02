import { Color, MathUtils, Vector2, Vector3, Vector4 } from 'three/webgpu'
import { uniform } from 'three/tsl'
import { config } from '../config'
import { findFoliage } from '../trees/find-foliage'
import { treeSpecies } from '../trees/tree-species'
import { findDayOfYear } from './find-day-of-year'
import { createCoverMaps } from '../weather/create-cover-maps'
import { findComingWeather } from '../weather/find-coming-weather'
import { findSunPosition } from './find-sun-position'
import { passAir } from './pass-air'
import { followYear } from './follow-year'

export type EnvironmentSettings = typeof config.environment

/** Light that a change needs before it can be shown; both are called while the environment already is the coming one */
export interface LightWork {
  /** Whether all of it is there, so that the change shows in this very frame */
  isReady: () => boolean
  /** Makes it, a piece per frame */
  prepare: () => Generator<void>
}

const { DEG2RAD, smoothstep } = MathUtils
/** Through the year, as [day, value]: how much of the lawn is straw and how damp soil and lawn are; read off spring photos of 2020 and 2021, the rest is a guess */
const straw: [number, number][] = [[67, 0.22], [90, 0.95], [102, 0.95], [120, 0.05], [132, 0], [274, 0], [320, 0.45]]
const damp: [number, number][] = [[67, 1], [90, 0.6], [101, 0.12], [125, 0], [274, 0], [310, 1]]
/** Fountains run from May to September */
const fountainSeason: [number, number][] = [[120, 0], [121, 1], [273, 1], [274, 0]]

/**
 * The one place that knows date, time and weather. Everything lit reads from here: values for code, uniforms for shaders.
 * The settings name the kind of weather; weather/weather.ts turns it into uniforms bit by bit.
 */
export class Environment {
  readonly settings: EnvironmentSettings = { ...config.environment }
  /** From the ground towards the sun */
  readonly sunDirection = new Vector3()
  /** Light of the sun on a surface that faces it */
  readonly sunLight = new Color()
  /** The same above the clouds */
  readonly sunAboveClouds = new Color()
  elevation = 0
  /** 1 when clouds hide the sun altogether */
  overcast = 0
  /** 1 while the sky around the sun shines through the thickest air */
  dimsSky = 0
  /** 1 while a low sun shows the haze in the air, 0 at noon, at night, under closed clouds and in the clean air of snowy days */
  lowSun = 0
  /** How far the weather of the settings covers the ground with snow in the end, 0 to 1 */
  snowShare = 0
  readonly uniforms = {
    sunDirection: uniform(new Vector3()),
    sunHeading: uniform(new Vector2()),
    sunLight: uniform(new Vector3()),
    skyStrength: uniform(1),
    /** 1 while the sun lights the sky, 0 at night */
    daylight: uniform(1),
    /** 1 by day while clouds hide the sun altogether, 0 in sunshine and at night */
    dullDay: uniform(0),
    /** How pure the blue of the sky is; low sun shines through more haze */
    skyPurity: uniform(1),
    twilight: uniform(0),
    /** 1 while the sun is low in an open sky, 0 by day and at night */
    lowSky: uniform(0),
    haze: uniform(0),
    contrast: uniform(1),
    saturation: uniform(1),
    occlusion: uniform(1),
    /** 1 while street lamps burn */
    lamps: uniform(0),
    /** Share of windows with light behind them: 0 by day, rising at dusk to the setting of the same name, few after midnight. A lit room at night has a radiance of about 0.05 */
    litWindows: uniform(0),
    /** Share of the lawn that is straw */
    straw: uniform(0),
    damp: uniform(0),
    /** Leaves on the common street trees, for everything that stands for trees without being one */
    leaves: uniform(1),
    /** How far the leaves have turned yellow, for trees that are too far away to have their own */
    yellowLeaves: uniform(0),
    /** 1 while fountains hold water */
    fountains: uniform(0),
    /** Lit signs, which daylight outshines */
    signs: uniform(1),
    /** Weather, set by weather/weather.ts; all but temperature, air, wind and leaves are 0 on a clear dry summer day. Meaning and units: weather/weather-state.ts */
    temperature: uniform(18),
    humidity: uniform(0.5),
    /** Snow on the ground from none to closed, its depth in metres, and 1 for old dirty snow */
    snowCover: uniform(0),
    snowDepth: uniform(0),
    /** Metres of snow on streets, which are ploughed */
    streetSnow: uniform(0),
    /** How far the lanes of the avenue (x) and of other streets (y) are worn bare since the last snowfall, 1 also without any snow, see weather/step-road-clear.ts */
    roadClear: uniform(new Vector2(1, 1)),
    /** Share of cars' glass and bonnets that carries snow, and the same on cars where it has not slid */
    carSnow: uniform(new Vector4()),
    /** Shares of parked cars that were driven, driven or dug out, and cleared at all, see find-car-shares.ts */
    carShares: uniform(new Vector3()),
    /** Share of pitched roofs that lies bare since their snow slid off, and share of the ground's snow that lies on them */
    roofSnow: uniform(new Vector2()),
    snowAge: uniform(0),
    /** Dirt on snow near roads and soil, and share of all dirt in snow that the slider leaves, see weather-state.ts */
    snowGrime: uniform(0),
    snowDirt: uniform(1),
    /** Hard crust on the snow, 0-1 */
    crust: uniform(0),
    /** What has fallen on branches, 0-1, and the load at which the first of them dump theirs */
    branchSnow: uniform(0),
    branchLimit: uniform(1),
    slush: uniform(0),
    ice: uniform(0),
    /** Metres */
    iceThickness: uniform(0),
    frost: uniform(0),
    /** 1 when everything is soaked, and the share of hollows that hold water */
    wetness: uniform(0),
    puddles: uniform(0),
    flood: uniform(0),
    mud: uniform(0),
    /** Fallen leaves on the ground, 1 in the middle of October, and how far they have rotted */
    litter: uniform(0),
    litterDecay: uniform(0),
    /** Poplar fluff and pollen */
    fluff: uniform(0),
    pollen: uniform(0),
    /** Share of the heaviest rain and snowfall */
    rain: uniform(0),
    snowfall: uniform(0),
    /** Metres per second */
    wind: uniform(0),
    windDirection: uniform(0),
    gusts: uniform(0),
    /** Added to haze, and mist close to the ground, 0-1 */
    weatherHaze: uniform(0),
    mist: uniform(0),
  }
  /** Pictures that snow and rain read, see weather/create-cover-maps.ts */
  readonly cover = createCoverMaps()
  private listeners: (() => void)[] = []
  /** The newest settings asked for; settings are the ones shown */
  private wanted: EnvironmentSettings = { ...config.environment }
  private light: LightWork | undefined = undefined
  private coming: { settings: EnvironmentSettings; work: Generator<void> } | undefined = undefined
  private isStale = false

  constructor() {
    this.refresh()
  }

  /** The newest settings asked for, which may still wait for their light; read only */
  get asked(): EnvironmentSettings {
    return this.wanted
  }

  /** Calls back after every change, in the order of registration; returns what ends that */
  onChange(listener: () => void) {
    this.listeners.push(listener)
    return () => { this.listeners = this.listeners.filter((other) => other !== listener) }
  }

  /** Light to have before a change is shown */
  beforeChange(light: LightWork) {
    this.light = light
  }

  /** Takes effect with the next update when the light for it is there, otherwise as soon as it is made; of several calls in the meantime only the last counts */
  change(settings: Partial<EnvironmentSettings>) {
    Object.assign(this.wanted, settings)
    this.isStale = true
  }

  /** While a change waits for its light */
  get isBusy() {
    return this.isStale || this.coming !== undefined
  }

  /** Call every frame before rendering */
  update() {
    if (!this.isBusy) return
    const { light, wanted } = this
    if (!light || this.under({ settings: wanted, work: () => light.isReady() })) {
      this.coming?.work.return(undefined)
      this.coming = undefined
      this.isStale = false
      this.show(wanted)
      return
    }
    if (!this.coming) {
      this.isStale = false
      this.coming = { settings: { ...wanted }, work: light.prepare() }
    }
    const { settings, work } = this.coming
    if (!this.under({ settings, work: () => work.next().done })) return
    this.coming = undefined
    this.show(settings)
  }

  /** Does a piece of work as if other settings were already shown */
  under<T>({ settings, work }: { settings: EnvironmentSettings; work: () => T }) {
    const shown = { ...this.settings }
    Object.assign(this.settings, settings)
    this.refresh()
    const result = work()
    Object.assign(this.settings, shown)
    this.refresh()
    return result
  }

  private show(settings: EnvironmentSettings) {
    Object.assign(this.settings, settings)
    this.refresh()
    for (const listener of this.listeners) listener()
  }

  private refresh() {
    const { settings, uniforms } = this
    const { elevation, azimuth } = settings.manualSun ? { elevation: settings.sunElevation, azimuth: settings.sunAzimuth } : findSunPosition(settings)
    this.elevation = elevation
    this.sunDirection.setFromSphericalCoords(1, (90 - elevation) * DEG2RAD, (180 - azimuth) * DEG2RAD)
    // Kasten and Young: the air is about 38 times thicker towards the horizon
    const airMass = 1 / (Math.max(this.sunDirection.y, 0) + 0.50572 * (Math.max(elevation, 0) + 6.07995) ** -1.6364)
    const { aboveAir, extinction, cloudExtinction, lowSunHaze, hazeFrom, byDay: [from, to], low, haze: lowHaze } = config.sun
    this.overcast = smoothstep(settings.cloudCover, 0.5, 0.95) * Math.min(settings.cloudDensity * 3, 1)
    const strength = aboveAir * settings.sunStrength * smoothstep(elevation, -0.6, 0.6)
    const day = smoothstep(elevation, from, to)
    const loss = MathUtils.lerp(1, cloudExtinction, smoothstep(elevation, 2, 25))
    const full = aboveAir * settings.sunStrength
    const onClouds = new Color().fromArray(passAir({ marks: low.clouds, elevation })).multiplyScalar(full)
    // light from the rest of the sky takes some of the colour away
    onClouds.lerp(greyOf(onClouds), 0.15)
    this.sunAboveClouds.copy(onClouds).lerp(new Color().fromArray(extinction.map((share) => strength * Math.exp(-share * airMass * loss))), day).lerp(this.findLightOnCover({ strength, airMass }), this.overcast)
    const onGround = new Color().fromArray(passAir({ marks: low.ground, elevation })).multiplyScalar(strength)
    this.sunLight.copy(onGround).lerp(new Color().fromArray(extinction.map((share, i) => strength * Math.exp(-share * airMass - lowSunHaze[i] * Math.max(airMass - hazeFrom, 0)))), day).multiplyScalar(1 - this.overcast)
    this.snowShare = this.findSnowShare()
    this.dimsSky = smoothstep(elevation, -6, -1) * (1 - smoothstep(elevation, 5, 13)) * (1 - this.overcast)
    this.lowSun = (1 - smoothstep(elevation, lowHaze.to, lowHaze.from)) * smoothstep(elevation, -5, 1) * (1 - this.overcast) * (1 - this.snowShare)
    // among snow eyes take the light of a low sun for whiter than it is
    this.sunLight.lerp(greyOf(this.sunLight), this.snowShare * config.snowLight.whiteSun)
    const lamps = settings.lamps === 'automatic' ? 1 - smoothstep(elevation, -4, -1) : Number(settings.lamps === 'on')

    uniforms.sunDirection.value.copy(this.sunDirection)
    uniforms.sunHeading.value.set(this.sunDirection.x, this.sunDirection.z).normalize()
    uniforms.sunLight.value.setFromColor(this.sunLight)
    uniforms.skyStrength.value = settings.skyStrength
    uniforms.daylight.value = smoothstep(elevation, -5, 1)
    uniforms.dullDay.value = this.overcast * uniforms.daylight.value
    uniforms.skyPurity.value = MathUtils.lerp(0.4, 1, smoothstep(elevation, 0, 18))
    uniforms.twilight.value = (1 - smoothstep(elevation, -1, 8)) * Math.exp(Math.min(elevation, 0) * 0.6)
    uniforms.lowSky.value = this.dimsSky
    uniforms.haze.value = settings.haze + lowHaze.most * this.lowSun
    uniforms.contrast.value = settings.contrast
    // eyes and cameras see less colour in the dark
    uniforms.saturation.value = MathUtils.lerp(settings.saturation * config.night.colour, settings.saturation, smoothstep(elevation, -7, 14))
    uniforms.occlusion.value = settings.occlusion
    uniforms.lamps.value = lamps * settings.lampStrength
    uniforms.litWindows.value = settings.litWindows * (1 - smoothstep(elevation, -6, 1)) * shareAwake(settings.hour)
    const today = findDayOfYear(settings)
    uniforms.straw.value = followYear({ marks: straw, day: today })
    uniforms.damp.value = followYear({ marks: damp, day: today })
    const foliage = findFoliage({ species: treeSpecies.linden, settings })
    uniforms.leaves.value = 1 - foliage.bare
    uniforms.yellowLeaves.value = foliage.yellow
    uniforms.fountains.value = followYear({ marks: fountainSeason, day: today })
    uniforms.signs.value = MathUtils.lerp(0.03, 1, smoothstep(elevation, -6, 8))
  }

  /** A closed cover is lit from above, which a low sun does only faintly, and the blue sky above it then outweighs the sun: such an evening just turns grey */
  private findLightOnCover({ strength, airMass }: { strength: number; airMass: number }) {
    const { extinction, overcastExtinction, dusk, byDay: [, to] } = config.sun
    const steep = Math.min((Math.max(this.sunDirection.y, 0) + 0.08) / 0.6, 1)
    const light = new Color().fromArray(extinction.map((share) => strength * steep * Math.exp(-share * airMass * overcastExtinction)))
    const dull = greyOf(light).multiply(new Color().fromArray(dusk))
    return dull.lerp(light, smoothstep(this.elevation, 0, to))
  }

  private findSnowShare() {
    return Math.min(findComingWeather(this.settings).snow * 20, 1)
  }
}

/** Share of people still or already up who were up in the evening */
function shareAwake(hour: number) {
  const { bedtime: [from, to], nightOwls } = config.windows
  return hour < 12 ? MathUtils.lerp(nightOwls, 0.8, smoothstep(hour, 4.5, 7.5)) : MathUtils.lerp(1, nightOwls, smoothstep(hour, from, to))
}

function greyOf({ r, g, b }: Color) {
  const grey = r * 0.2126 + g * 0.7152 + b * 0.0722
  return new Color(grey, grey, grey)
}
