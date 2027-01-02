import { siteFiles } from '../../storage/site-files'
import type { Weather } from '../../weather/weather'
import type { WeatherScene } from '../../weather/weather-scene'
import { weatherScenes } from '../../weather/weather-scenes'
import { createButton } from './create-button'
import { createPart } from './create-part'
import type { PanelModel, PanelSection } from './panel-section'
import { showText } from './show-text'
import { texts } from './texts'
import { writeHour } from './write-hour'

const words = texts.scenes
const names: Record<string, string> = words.names
const scenes = Object.entries<WeatherScene>(weatherScenes)

/** Computers show all scenes from the start; on phones they would hide the model, so there they are a strip to swipe */
const roomy = '(min-width: 641px)'

/** Ready moods with a picture each: date, hour, weather and past at one press. The first tile stands for every other moment */
export function createScenesSection(model: PanelModel): PanelSection {
  const section = new ScenesSection(model)
  return { page: 'home', title: words.title, isUntitled: true, content: [section.list], refresh: () => section.refresh() }
}

class ScenesSection {
  readonly list: HTMLElement
  private readonly model: PanelModel
  private readonly opener = createButton({ label: words.all, name: 'more', press: () => this.toggle() })
  private readonly tiles: HTMLButtonElement[]
  /** Hour and date of the own moment */
  private readonly custom = createPart({ tag: 'i', name: 'frame', text: words.automatic })
  private remembered: ReturnType<Weather['remember']> | undefined = undefined
  private hasPictures = false
  private isOpen = false
  private shown: number | undefined = undefined

  constructor(model: PanelModel) {
    this.model = model
    this.tiles = [createTile({ text: words.custom, frame: this.custom, press: () => this.showCustom() }), ...scenes.map(([name, scene]) => createTile({ text: names[name], frame: createPart({ tag: 'i', name: 'frame' }), press: () => this.show(scene) }))]
    this.list = createPart({ tag: 'div', name: 'scenes', attributes: { role: 'group', 'aria-label': words.title }, children: [...this.tiles, this.opener] })
    this.list.addEventListener('keydown', (event) => this.step(event))
    this.takeFocus(0)
    this.open(matchMedia(roomy).matches)
  }

  /** The mark follows the weather itself, so it goes with any change by hand and comes back with a copied link */
  refresh() {
    if (!this.hasPictures) this.loadPictures()
    const active = scenes.findIndex(([, scene]) => this.model.weather.isShowing(scene)) + 1
    if (active === 0) this.keepCustom()
    if (active === this.shown) return
    this.shown = active
    this.tiles.forEach((tile, i) => tile.setAttribute('aria-pressed', String(i === active)))
    this.takeFocus(active)
    // the panel may still be hidden, and then has no sizes
    requestAnimationFrame(() => this.reveal(this.tiles[active]))
  }

  private keepCustom() {
    const { weather } = this.model
    this.remembered = weather.remember()
    showText({ part: this.custom, text: `${writeHour(weather.date.hour)}\n${weather.date.day} ${texts.months[weather.date.month - 1].slice(0, 3)}` })
  }

  /** Back to the own moment, or the automatic weather of this one while there is none */
  private showCustom() {
    if (this.shown === 0) return
    const { weather } = this.model
    weather.pause()
    if (this.remembered) weather.recall(this.remembered)
    else weather.clearSpells()
    this.refresh()
  }

  private show(scene: WeatherScene) {
    const { weather } = this.model
    weather.pause()
    weather.showScene(scene)
    this.refresh()
  }

  /** Only once somebody looks at the panel; a tile without a picture stays plain */
  private loadPictures() {
    this.hasPictures = true
    scenes.forEach(([name], i) => void loadPicture({ name, tile: this.tiles[i + 1] }))
  }

  private toggle() {
    this.open(!this.isOpen)
    if (!this.isOpen) this.reveal(this.tiles[this.shown ?? 0])
  }

  private open(isOpen: boolean) {
    this.isOpen = isOpen
    this.list.classList.toggle('all', this.isOpen)
    this.opener.setAttribute('aria-expanded', String(this.isOpen))
    this.opener.textContent = this.isOpen ? words.fewer : words.all
  }

  /** Tab goes to the list once, the arrows go on inside it and not to the walker */
  private step(event: KeyboardEvent) {
    const from = this.tiles.findIndex((tile) => tile === event.target)
    const to = findNext({ key: event.key, from, last: this.tiles.length - 1, row: this.isOpen ? this.countRow() : 1 })
    if (from < 0 || to === undefined) return
    event.preventDefault()
    event.stopPropagation()
    this.takeFocus(to)
    this.tiles[to].focus({ preventScroll: true })
    this.reveal(this.tiles[to])
    if (this.isOpen) this.tiles[to].scrollIntoView({ block: 'nearest' })
  }

  private takeFocus(index: number) {
    this.tiles.forEach((tile, i) => (tile.tabIndex = i === index ? 0 : -1))
  }

  private countRow() {
    return this.tiles.filter(({ offsetTop }) => offsetTop === this.tiles[0].offsetTop).length
  }

  /** Moves only the strip, never the page around it */
  private reveal(tile: HTMLElement) {
    const { left, width } = tile.getBoundingClientRect()
    const box = this.list.getBoundingClientRect()
    if (left < box.left || left + width > box.right) this.list.scrollLeft += left + width / 2 - box.left - box.width / 2
  }
}

function createTile({ text, frame, press }: { text: string; frame: HTMLElement; press: () => void }) {
  const tile = createPart({ tag: 'button', attributes: { type: 'button', 'aria-pressed': 'false' }, children: [frame, createPart({ tag: 'span', text })] })
  tile.addEventListener('click', press)
  return tile
}

async function loadPicture({ name, tile }: { name: string; tile: HTMLElement }) {
  const address = await siteFiles.loadAddress(`data/scenes/${name}.jpg`).catch(() => undefined)
  if (!address) return
  const picture = createPart({ tag: 'img', attributes: { alt: '', src: address, draggable: 'false' } })
  const isPicture = await picture.decode().then(() => true, () => false)
  URL.revokeObjectURL(address)
  if (isPicture) tile.querySelector('.frame')?.append(picture)
}

function findNext({ key, from, last, row }: { key: string; from: number; last: number; row: number }) {
  const places: Record<string, number> = { ArrowLeft: from - 1, ArrowRight: from + 1, ArrowUp: from - row, ArrowDown: from + row, Home: 0, End: last }
  if (!(key in places)) return undefined
  return Math.min(Math.max(places[key], 0), last)
}
