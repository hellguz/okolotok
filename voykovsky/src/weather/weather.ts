import { MathUtils } from 'three/webgpu'
import type { Environment, EnvironmentSettings } from '../environment/environment'
import { changeCauses } from './change-causes'
import { changeSpells } from './change-spells'
import { copyStores } from './copy-stores'
import { createMoment } from './create-moment'
import { findBranchLoad } from './find-branch-load'
import { findCarShares } from './find-car-shares'
import { findAutomaticSettings } from './find-automatic-settings'
import { findSceneSettings } from './find-scene-settings'
import { findSpells } from './find-spells'
import { finishWeather } from './finish-weather'
import { listByHand } from './list-by-hand'
import { mostSpells } from './most-spells'
import { moveDate } from './move-date'
import { moveHour } from './move-hour'
import { passTime } from './pass-time'
import { planWeather } from './plan-weather'
import { readResults } from './read-results'
import { readSlider } from './read-slider'
import { readSpells } from './read-spells'
import { resolveWeather } from './resolve-weather'
import type { Spell } from './spell'
import { stepWeather } from './step-weather'
import type { WeatherAmounts } from './weather-amounts'
import { automaticWeather, resultSliders, type ByHand, type WeatherByHand } from './weather-by-hand'
import type { CauseName, WeatherCauses } from './weather-causes'
import type { WeatherMoment } from './weather-moment'
import type { WeatherScene } from './weather-scene'
import type { WeatherState } from './weather-state'
import { writeWeatherAddress } from './write-weather-address'

/** Metres of snow from which the ground counts as covered */
const closedAt = 0.05
/** Hours per second: a day in each step */
const fastest = 24

/**
 * The state of the weather, handed to the shaders as uniforms. Another kind of weather, hour or slider sets it moving in fast motion;
 * another date, length or past shows its finished state at once. Clouds are settings of their own, see find-weather.ts, because the sky is drawn once per change
 */
export class Weather {
  readonly state: WeatherState
  private environment: Environment
  private moment: WeatherMoment
  /** The state that the uniforms hold */
  private shown: WeatherState
  private shownDate: string
  private kind: string
  private past: string
  /** Time has passed since the weather was last chosen */
  private hasPassed = false
  private isJumping = false
  private hoursPerSecond = 0
  /** Seconds since the last step of running time */
  private waiting = 0

  constructor(environment: Environment) {
    this.environment = environment
    const { settings } = environment
    this.moment = createMoment(settings)
    this.state = this.moment.state
    this.shown = { ...this.state }
    this.shownDate = findDate(settings)
    this.kind = settings.weather
    this.past = findPast(settings)
    this.publish()
    environment.onChange(() => this.follow())
  }

  /** Whether snow, rain or rime has to know what lies under a roof */
  get needsShelter() {
    const { snow, wetness, rain, snowfall, frost } = this.state
    return snow > 0 || wetness > 0 || rain > 0 || snowfall > 0 || frost > 0
  }

  update(seconds: number) {
    this.run(seconds)
    this.moment.seconds = seconds
    stepWeather(this.moment)
    if (this.hasChanged()) this.publish()
  }

  /** Jumps to the end of the weather of the settings, for pictures */
  settle() {
    this.moment.plan = planWeather(this.environment.settings)
    finishWeather(this.moment)
    this.publish()
  }

  /** What lies and stands on each kind of place now; read only */
  get stores() {
    return this.moment.stores
  }

  /** The past in order; its last spell is the weather of now */
  get spells(): readonly Spell[] {
    return findSpells(this.environment.asked)
  }

  /** Hours that pass in a second, 0 while time stands still */
  get speed() {
    return this.hoursPerSecond
  }

  get date() {
    const { month, day, hour } = this.environment.asked
    return { month, day, hour }
  }

  /** Values that the weather is heading for; the picture follows within seconds */
  readCauses() {
    const { state, moment: { plan } } = this
    const { weather, temperature, precipitation, wind, windDirection, cloudCover, cloudDensity } = this.environment.asked
    const byHand = listByHand(this.environment.asked)
    const resolved = resolveWeather(this.environment.asked)
    return {
      /** What it is like now, also while the year decides */
      kind: resolved.name,
      /** Whether the kind of weather is the one of the year */
      isKindAutomatic: weather === 'automatic',
      isKindByHand: byHand.includes('kind'),
      values: {
        temperature: { value: findShown(temperature, plan.temperature), isAutomatic: !byHand.includes('temperature') },
        precipitation: { value: findShown(precipitation, plan.precipitation), isAutomatic: !byHand.includes('precipitation') },
        wind: { value: findShown(wind, plan.wind), isAutomatic: !byHand.includes('wind') },
        windDirection: { value: findShown(windDirection, readSlider({ name: 'windDirection', state })), isAutomatic: !byHand.includes('windDirection') },
        cloudCover: { value: cloudCover, isAutomatic: !byHand.includes('cloudCover') },
        cloudDensity: { value: cloudDensity, isAutomatic: !byHand.includes('cloudDensity') },
        days: { value: this.spells[this.spells.length - 1].hours / 24, isAutomatic: !byHand.includes('days') },
      } satisfies Record<CauseName, { value: number; isAutomatic: boolean }>,
    }
  }

  /** Other weather: changes the spell of now, or begins a new one after time has passed and for another kind */
  setCauses(causes: Partial<WeatherCauses>) {
    this.environment.change(changeCauses({ settings: this.environment.asked, causes, hasPassed: this.hasPassed }))
    if (Object.keys(causes).some((name) => name !== 'days')) this.hasPassed = false
  }

  setAmounts(amounts: Partial<WeatherAmounts>) {
    this.environment.change(amounts)
  }

  /** For tests: overrules what the weather leads to */
  setResults(results: Partial<Omit<WeatherByHand, DriverName>>) {
    this.environment.change(results)
  }

  /** Without an index the spell becomes the weather of now */
  addSpell(spell: Spell, index = this.spells.length) {
    if (!(index >= 0 && index <= this.spells.length)) throw new Error(`No place ${index} in the list of spells`)
    this.setSpells(this.spells.toSpliced(index, 0, spell))
  }

  changeSpell(index: number, change: Partial<Spell>) {
    this.setSpells(this.spells.with(index, { ...this.findSpell(index), ...change }))
  }

  removeSpell(index: number) {
    this.findSpell(index)
    if (this.spells.length === 1) this.clearSpells()
    else this.setSpells(this.spells.toSpliced(index, 1))
  }

  moveSpell(from: number, to: number) {
    this.findSpell(to)
    this.setSpells(this.spells.toSpliced(from, 1).toSpliced(to, 0, this.findSpell(from)))
  }

  /** Everything back to the automatic weather of date and hour */
  clearSpells() {
    this.jump(findAutomaticSettings({ ...this.environment.asked, ...automaticWeather, byHand: '' }))
  }

  /** Date, hour, weather and past of a scene at once */
  showScene(scene: WeatherScene) {
    this.jump(findSceneSettings(scene))
  }

  /** Everything that a scene would change, to come back to it with recall() */
  remember(): Partial<EnvironmentSettings> {
    const { asked } = this.environment
    const names = Object.keys({ ...findSceneSettings({ ...this.date, weather: 'clear' }), byHand: '' })
    return Object.fromEntries(names.map((name) => [name, Reflect.get(asked, name)]))
  }

  recall(settings: Partial<EnvironmentSettings>) {
    this.jump(settings)
  }

  /** Another hour of the day by hand */
  goToHour(hour: number) {
    const { asked } = this.environment
    if (asked.weather === 'automatic') this.jump(moveHour({ settings: asked, hour }))
    else this.environment.change(moveHour({ settings: asked, hour }))
  }

  /** Another date by hand, with its own weather */
  goToDate(date: { month: number; day: number }) {
    this.jump(moveDate({ settings: this.environment.asked, ...date }))
  }

  /** Whether everything still is as the scene has set it */
  isShowing(scene: WeatherScene) {
    const { asked } = this.environment
    return Object.entries(findSceneSettings(scene)).every(([name, value]) => name === 'byHand' || Reflect.get(asked, name) === value)
  }

  /** Time and weather go on for some hours, see pass-time.ts */
  passTime(hours: number) {
    this.jump(passTime({ settings: this.environment.asked, hours }))
    this.hasPassed = true
  }

  play(hoursPerSecond: number) {
    if (!(hoursPerSecond > 0 && hoursPerSecond <= fastest)) throw new Error(`Time can run with up to ${fastest} hours per second, not ${hoursPerSecond}`)
    this.hoursPerSecond = hoursPerSecond
  }

  pause() {
    this.hoursPerSecond = 0
    this.waiting = 0
  }

  readResults() {
    return readResults(this.state)
  }

  /** For a link to this state */
  writeAddress() {
    return writeWeatherAddress(this.environment.asked)
  }

  private findSpell(index: number) {
    const spell = this.spells[index]
    if (!spell) throw new Error(`No spell ${index} in the list of ${this.spells.length}`)
    return spell
  }

  private setSpells(spells: Spell[]) {
    this.jump(changeSpells({ settings: this.environment.asked, spells }))
  }

  /** The end of these settings shows at once */
  private jump(settings: Partial<EnvironmentSettings>) {
    // settings that are wrong must not get as far as the light
    readSpells(settings.spells ?? '')
    this.hasPassed = false
    this.isJumping = true
    this.environment.change(settings)
  }

  /** Light and clouds are worked out anew for each step, so time runs in steps of a second */
  private run(seconds: number) {
    if (this.hoursPerSecond === 0) return
    this.waiting += seconds
    if (this.waiting < 1) return
    const hours = Math.min(this.waiting * this.hoursPerSecond, mostSpells.hours)
    this.waiting = 0
    this.passTime(hours)
  }

  /** Runs before the light follows the same change, so that both show it in one picture */
  private follow() {
    const { settings } = this.environment
    const before = this.moment.plan.byHand
    const [date, past, isJumping] = [findDate(settings), findPast(settings), this.isJumping]
    const isOtherWeather = settings.weather !== this.kind || drivers.some((name) => before[name] !== settings[name])
    const isOtherTime = isJumping || date !== this.shownDate || (past !== this.past && !isOtherWeather)
    this.shownDate = date
    this.kind = settings.weather
    this.past = past
    this.isJumping = false
    if (isOtherTime) {
      this.settle()
      return
    }
    const { moment } = this
    moment.plan = planWeather(settings)
    // what was set by hand shows at once, and so does what the weather makes of it when it is given back
    const isTest = resultSliders.some(({ name }) => before[name] !== settings[name])
    if (isTest) Object.assign(moment, { stores: copyStores(moment.plan.end), progress: 1 })
    else Object.assign(moment, { from: copyStores(moment.stores), progress: 0 })
    stepWeather(Object.assign(moment, { seconds: 0 }))
    this.publish()
  }

  private hasChanged() {
    for (const key of keys) if (this.state[key] !== this.shown[key]) return true
    return false
  }

  private publish() {
    const { state, shown, environment } = this
    const { uniforms } = environment
    for (const key of keys) shown[key] = state[key]
    for (const key of sameName) uniforms[key].value = state[key]
    uniforms.snowDepth.value = state.snow
    uniforms.snowCover.value = MathUtils.smoothstep(state.snow, 0, closedAt)
    const { load, limit } = findBranchLoad(this.moment.stores)
    uniforms.branchSnow.value = load
    uniforms.branchLimit.value = limit
    uniforms.weatherHaze.value = state.haze
    const { depths, slid } = this.moment.stores
    const [glass, bonnet] = [depths.carGlass, depths.carBonnet]
    uniforms.streetSnow.value = depths.drivenRoad
    uniforms.roadClear.value.set(this.moment.stores.avenueClear, this.moment.stores.streetClear)
    const { driven, dug, scraped } = findCarShares(this.moment.stores)
    uniforms.carShares.value.set(driven, dug, scraped)
    uniforms.roofSnow.value.set(MathUtils.smoothstep(slid.pitchedRoof, 0.01, 0.08) * (1 - MathUtils.smoothstep(depths.pitchedRoof, 0.03, 0.14)), findCoverShare(depths.pitchedRoof))
    uniforms.carSnow.value.set(findCoverShare(glass), findCoverShare(bonnet), findCoverShare(glass + slid.carGlass), findCoverShare(bonnet + slid.carBonnet))
  }
}

/** Share of a car that so many metres of snow cover */
function findCoverShare(metres: number) {
  return MathUtils.smoothstep(metres, 0, 0.015)
}

function findDate({ month, day }: { month: number; day: number }) {
  return `${month}-${day}`
}

/** Everything that says for how long and after what */
function findPast({ spells, days }: { spells: string; days: ByHand }) {
  return `${spells} ${days}`
}

function findShown(asked: ByHand, live: number) {
  return asked === 'automatic' ? live : asked
}

type DriverName = (typeof drivers)[number]

const drivers = ['temperature', 'precipitation', 'wind', 'windDirection'] as const
const sameName = ['temperature', 'humidity', 'wind', 'windDirection', 'gusts', 'rain', 'snowfall', 'snowAge', 'snowGrime', 'snowDirt', 'crust', 'slush', 'ice', 'iceThickness', 'frost', 'wetness', 'puddles', 'flood', 'litter', 'litterDecay', 'mud', 'fluff', 'pollen', 'mist'] as const
const keys = [...sameName, 'snow', 'haze'] as const
