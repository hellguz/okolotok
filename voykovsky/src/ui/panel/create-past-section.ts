import { describeSpell } from '../../weather/describe-spell'
import { findSnowShare } from '../../weather/find-snow-share'
import { mostSpells } from '../../weather/most-spells'
import type { Spell } from '../../weather/spell'
import { weatherExamples } from '../../weather/weather-examples'
import { createButton } from './create-button'
import { createIcon } from './create-icon'
import { createPart } from './create-part'
import type { PanelModel, PanelSection } from './panel-section'
import { SpellEditor } from './spell-editor'
import { SpellDrag } from './spell-drag'
import { texts } from './texts'
import { writeDegrees } from './write-degrees'
import { writeLength } from './write-length'

const words = texts.past
const newSpell: Spell = { hours: 24, temperature: -5, precipitation: 0.45, wind: 2, windFrom: 270, openSky: 0, snow: 0, puddles: 0 }

/** The weather before the one of now as a row of coloured blocks, time that passes, and examples */
export function createPastSection(model: PanelModel): PanelSection {
  const past = new PastSection(model)
  return { page: 'advanced', title: words.title, extra: past.clear, content: past.content, refresh: () => past.refresh() }
}

class PastSection {
  readonly content: Node[]
  readonly clear = createButton({ label: words.clear, name: 'automatic', press: () => this.clearAll() })
  private readonly model: PanelModel
  private readonly strip = createPart({ tag: 'div', name: 'strip', attributes: { role: 'group', 'aria-label': words.title } })
  private readonly editor: SpellEditor
  private readonly examples: HTMLElement
  private readonly intro = createPart({ tag: 'p', name: 'note', text: words.empty })
  private readonly opener = createButton({ label: words.examples, press: () => this.toggleExamples() })
  private areExamplesOpen = false
  private selected: number | undefined = undefined
  private shown = ''

  constructor(model: PanelModel) {
    this.model = model
    this.editor = new SpellEditor({
      change: (change) => this.selected !== undefined && this.act(() => model.weather.changeSpell(this.selected ?? 0, change)),
      move: (by) => this.move(this.selected ?? 0, (this.selected ?? 0) + by),
      remove: () => this.remove(),
      close: () => this.leave(),
    })
    new SpellDrag({ strip: this.strip, move: ({ from, to }) => this.move(from, to) })
    this.examples = createPart({ tag: 'div', name: 'examples', children: Object.keys(weatherExamples).map((name) => createButton({ label: name[0].toUpperCase() + name.slice(1), press: () => this.showExample(name) })) })
    const steps = ([['hour', 1], ['quarter', 6], ['day', 24]] as const).map(([name, hours]) => createButton({ label: words.steps[name], press: () => this.act(() => model.weather.passTime(hours)) }))
    this.content = [
      this.strip,
      this.editor.element,
      this.intro,
      this.examples,
      createPart({ tag: 'div', name: 'labelled', children: [createPart({ tag: 'span', name: 'name', text: words.pass }), createPart({ tag: 'div', name: 'steps', children: steps })] }),
      createPart({ tag: 'div', name: 'steps', children: [createButton({ label: words.add, press: () => this.add() }), this.opener] }),
    ]
  }

  refresh() {
    const { spells } = this.model.weather
    const isEmpty = spells.length === 1
    if (this.selected !== undefined && this.selected > spells.length - 2) this.selected = undefined
    const text = `${this.selected} ${JSON.stringify(spells)}`
    this.intro.hidden = !isEmpty
    this.clear.hidden = this.model.weather.readCauses().isKindAutomatic
    this.opener.hidden = isEmpty
    this.opener.setAttribute('aria-expanded', String(this.areExamplesOpen))
    this.examples.hidden = !isEmpty && !this.areExamplesOpen
    if (text === this.shown) return
    this.shown = text
    this.draw(spells)
    this.editor.show({ spell: this.selected === undefined ? undefined : spells[this.selected], isFirst: this.selected === 0, isLast: this.selected === spells.length - 2 })
  }

  private draw(spells: readonly Spell[]) {
    const focused = [...this.strip.children].indexOf(document.activeElement ?? this.strip)
    const now = spells.length - 1
    const blocks = spells.map((spell, i) => (i === now ? createPart({ tag: 'div', name: 'spell now', children: fillBlock(spell), attributes: { title: describeSpell(spell) } }) : this.createBlock(spell, i)))
    this.strip.replaceChildren(...blocks)
    const again = this.strip.children[focused]
    if (again instanceof HTMLElement) again.focus({ preventScroll: true })
  }

  private createBlock(spell: Spell, index: number) {
    const label = describeSpell(spell)
    const block = createPart({ tag: 'button', name: `spell ${findLook(spell)}`, children: fillBlock(spell), attributes: { type: 'button', title: label, 'aria-label': `${index + 1}. ${label}`, 'aria-pressed': String(index === this.selected), 'data-index': String(index) } })
    block.addEventListener('click', () => this.select(index))
    return block
  }

  private select(index: number) {
    this.selected = index === this.selected ? undefined : index
    this.refresh()
    this.editor.element.scrollIntoView({ block: 'nearest' })
  }

  private leave() {
    const block = this.strip.children[this.selected ?? 0]
    this.selected = undefined
    this.refresh()
    if (block instanceof HTMLElement) this.strip.querySelector('button')?.focus({ preventScroll: true })
  }

  private move(from: number, to: number) {
    this.selected = to
    this.act(() => this.model.weather.moveSpell(from, to))
  }

  private remove() {
    const index = this.selected ?? 0
    this.selected = undefined
    this.act(() => this.model.weather.removeSpell(index))
  }

  /** A day of snow before the weather of now, ready to be changed */
  private add() {
    const { weather } = this.model
    const index = weather.spells.length - 1
    if (index >= mostSpells.count) return
    this.act(() => weather.addSpell(newSpell, index))
    // snow that lay there already becomes a block too, and that one is older
    const isStartNew = weather.spells.length === index + 3
    if (isStartNew) this.act(() => weather.moveSpell(index + 1, index))
    this.selected = isStartNew ? index + 1 : index
    this.refresh()
    this.editor.element.scrollIntoView({ block: 'nearest' })
  }

  private showExample(name: string) {
    this.selected = undefined
    this.areExamplesOpen = false
    this.act(() => this.model.weather.showScene(weatherExamples[name]))
  }

  private clearAll() {
    this.selected = undefined
    this.model.weather.clearSpells()
    this.refresh()
  }

  private toggleExamples() {
    this.areExamplesOpen = !this.areExamplesOpen
    this.refresh()
    this.examples.scrollIntoView({ block: 'nearest' })
  }

  private act(work: () => void) {
    work()
    this.refresh()
  }
}

function fillBlock(spell: Spell) {
  const { hours, temperature, snow } = spell
  const look = findLook(spell)
  const degrees = hours === 0 ? snow > 0 ? texts.results.centimetres(String(Math.round(snow * 100))) : '' : `${writeDegrees(temperature)}°`
  return [createIcon(look === 'start' ? 'snow' : look), createPart({ tag: 'b', text: hours === 0 ? words.start : writeLength(hours) }), createPart({ tag: 'span', text: degrees })]
}

/** Decides about icon and colour; both have names of their own in icons.ts and panel.css */
function findLook({ hours, temperature, precipitation, openSky }: Spell) {
  if (hours === 0) return 'start'
  if (precipitation === 0) return openSky > 0.5 ? 'clear' : 'clouds'
  const share = findSnowShare(temperature)
  return share === 1 ? 'snowfall' : share === 0 ? 'rain' : 'sleet'
}
