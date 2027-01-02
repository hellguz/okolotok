import type { WeatherCauses } from '../../weather/weather-causes'
import { weatherKinds } from '../../weather/weather-kinds'
import { Choice } from './choice'
import { createButton } from './create-button'
import { createPart } from './create-part'
import { findStop } from './find-stop'
import { findTile } from './find-tile'
import type { PanelModel, PanelSection } from './panel-section'
import { showText } from './show-text'
import { Slider } from './slider'
import { spellLengths } from './spell-lengths'
import { texts } from './texts'
import { weatherTiles, type WeatherTile } from './weather-tiles'
import { WindDial } from './wind-dial'
import { writeDegrees } from './write-degrees'
import { writeFalling } from './write-falling'
import { writeLength } from './write-length'

const words = texts.weather
const automatic = { temperature: 'automatic', precipitation: 'automatic', wind: 'automatic', windDirection: 'automatic', cloudCover: 'automatic', cloudDensity: 'automatic' } as const

/** The weather of now: pictures to pick from, and a slider for each cause */
export function createWeatherSection(model: PanelModel): PanelSection {
  const weather = new WeatherSection(model)
  return { page: 'weather', title: words.title, isUntitled: true, content: weather.content, refresh: () => weather.refresh() }
}

class WeatherSection {
  readonly content: Node[]
  private readonly release = createButton({ label: words.allAutomatic, name: 'automatic', press: () => this.giveAllBack() })
  private readonly model: PanelModel
  private readonly tiles: Choice<WeatherTile['name']>
  private readonly kind = createPart({ tag: 'output' })
  private readonly freeKind = createButton({ label: texts.auto, name: 'automatic', press: () => this.change({ kind: 'automatic' }) })
  private readonly kindRow = createPart({ tag: 'div', name: 'slider', children: [createPart({ tag: 'span', name: 'name', text: words.kind }), this.kind, this.freeKind] })
  private readonly falling: Slider
  private readonly temperature: Slider
  private readonly wind: Slider
  private readonly dial: WindDial
  private readonly clouds: Slider
  private readonly length: Slider
  private degrees = 0
  private windFrom = 0

  constructor(model: PanelModel) {
    this.model = model
    this.tiles = new Choice({ label: words.title, name: 'tiles', options: weatherTiles.map(({ name }) => ({ name, label: words.kinds[name] })), take: (name) => this.pick(name) })
    this.falling = new Slider({ label: words.falling, from: 0, to: 1, step: 0.01, name: 'wet', write: (value) => writeFalling({ value, degrees: this.degrees }), take: (precipitation) => this.change({ precipitation }), release: () => this.change({ precipitation: 'automatic' }) })
    this.temperature = new Slider({ label: words.temperature, from: -30, to: 35, step: 0.5, name: 'heat', write: (value) => words.degrees(writeDegrees(value)), take: (temperature) => this.warm(temperature), release: () => this.change({ temperature: 'automatic' }) })
    this.wind = new Slider({ label: words.wind, from: 0, to: 20, step: 0.5, write: (value) => (value < 0.3 ? words.calm : words.windSpeed(value.toFixed(value % 1 < 0.05 ? 0 : 1), namePoint(this.windFrom))), take: (wind) => this.change({ wind }), release: () => this.change({ wind: 'automatic', windDirection: 'automatic' }) })
    this.dial = new WindDial({ take: (windDirection) => this.turn(windDirection) })
    this.clouds = new Slider({ label: words.clouds, from: 0, to: 1, step: 0.01, write: writeShare, take: (cloudCover) => this.change({ cloudCover }), release: () => this.change({ cloudCover: 'automatic' }) })
    this.length = new Slider({ label: words.lasting, from: 0, to: spellLengths.length - 1, step: 1, write: (stop) => writeLength(spellLengths[stop]), take: (stop) => this.change({ days: spellLengths[stop] / 24 }), release: () => this.change({ days: 'automatic' }) })
    this.freeKind.setAttribute('aria-label', texts.letDecide(words.kind))
    this.content = [
      this.kindRow,
      this.tiles.element,
      this.temperature.element,
      this.falling.element,
      createPart({ tag: 'div', name: 'windy', children: [this.wind.element, this.dial.element] }),
      this.clouds.element,
      this.length.element,
      this.release,
    ]
  }

  refresh() {
    const causes = this.model.weather.readCauses()
    const { temperature, precipitation, wind, windDirection, cloudCover, cloudDensity, days } = causes.values
    const tile = findTile(causes)
    this.tiles.show(tile?.name)
    showText({ part: this.kind, text: tile ? '' : causes.kind })
    this.freeKind.hidden = !causes.isKindByHand
    this.kindRow.classList.toggle('by-hand', causes.isKindByHand)
    this.temperature.show(temperature)
    this.falling.show(precipitation)
    this.showDegrees(temperature.value)
    if (windDirection.value !== this.windFrom && this.dial.show(windDirection.value)) this.nameWind(windDirection.value)
    this.wind.show({ value: wind.value, isAutomatic: wind.isAutomatic && windDirection.isAutomatic })
    this.clouds.show(cloudCover)
    this.length.show({ value: findStop(days.value * 24), isAutomatic: days.isAutomatic })
    this.release.hidden = !causes.isKindByHand && [temperature, precipitation, wind, windDirection, cloudCover, cloudDensity, days].every(({ isAutomatic }) => isAutomatic)
  }

  /** The picture on a tile is what comes: only a temperature that fits it stays */
  private pick(name: WeatherTile['name']) {
    const tile = weatherTiles.find((tile) => tile.name === name)
    if (!tile) throw new Error(`There is no weather called ${name}`)
    const { coldest, warmest } = weatherKinds[tile.kind]
    const { temperature } = this.model.weather.readCauses().values
    const fits = !temperature.isAutomatic && temperature.value >= coldest && temperature.value <= warmest
    this.change({ kind: tile.kind, ...automatic, ...(fits && { temperature: temperature.value }), ...tile.clouds })
    this.tiles.show(name)
  }

  private giveAllBack() {
    this.model.weather.clearSpells()
  }

  private change(causes: Partial<WeatherCauses>) {
    this.model.weather.setCauses(causes)
  }

  private warm(temperature: number) {
    this.showDegrees(temperature)
    this.change({ temperature })
  }

  private turn(windDirection: number) {
    this.nameWind(windDirection)
    this.change({ windDirection })
  }

  /** The name of what falls follows the temperature at once */
  private showDegrees(degrees: number) {
    if (degrees === this.degrees) return
    this.degrees = degrees
    this.falling.rewrite()
  }

  private nameWind(from: number) {
    this.windFrom = from
    this.wind.rewrite()
  }
}

function writeShare(value: number) {
  return `${Math.round(value * 100)} %`
}

function namePoint(from: number) {
  return words.points[Math.round(from / 45) % 8]
}
