import { looks as allLooks, realistic, type LookSettings } from '../../looks/looks'
import { paletteNames, palettes, type PaletteName } from '../../looks/palettes'
import { Choice } from './choice'
import { createPart } from './create-part'
import type { PanelModel, PanelSection } from './panel-section'
import { Slider } from './slider'
import { texts } from './texts'
import { writeNumber } from './write-number'

const words = texts.look
const grey = ['#3f4a54', '#7f98a5', '#c9c6b8', '#8a9b6e']

/** The style of the picture; each one has sliders and colours of its own */
export function createLookSection({ pipeline: { looks } }: PanelModel): PanelSection {
  const options = looks.names.map((name) => ({ name, label: allLooks[name]?.label ?? words.realistic, colours: name === realistic ? grey : palettes[allLooks[name].settings.colours] }))
  const choice = new Choice({ label: words.title, name: 'looks', options, take: (name) => void looks.show(name) })
  const details = createPart({ tag: 'div', name: 'rows' })
  let shown: LookSettings | undefined = undefined
  return {
    page: 'picture',
    title: words.title,
    isOpen: true,
    extra: createPart({ tag: 'small', text: words.next }),
    content: [choice.element, details],
    refresh: () => {
      choice.show(looks.name)
      const { settings } = looks
      if (settings === shown) return
      shown = settings
      details.replaceChildren(...(settings ? createRows({ name: looks.name, settings, showColours: () => looks.showColours() }) : []))
    },
  }
}

function createRows({ name, settings, showColours }: { name: string; settings: LookSettings; showColours: () => void }) {
  const { amount, size } = allLooks[name]
  const palette = new Choice<PaletteName>({
    label: words.palette,
    name: 'looks',
    isLabelled: true,
    options: paletteNames.map((name) => ({ name, label: words.palettes[name], colours: palettes[name] })),
    take: (colours) => {
      settings.colours = colours
      palette.show(colours)
      showColours()
    },
  })
  palette.show(settings.colours)
  const sliders = [new Slider({ label: capitalise(amount.label), from: amount.from, to: amount.to, step: 0.01, write: writeShare, take: (value) => void (settings.amount = value) })]
  sliders[0].show({ value: settings.amount })
  if (size) {
    const slider = new Slider({ label: capitalise(size.label), from: size.from, to: size.to, step: size.isRelative ? 0.05 : 1, write: size.isRelative ? (value) => `× ${writeNumber(value)}` : writeNumber, take: (value) => void (settings.size = value) })
    slider.show({ value: settings.size })
    sliders.push(slider)
  }
  const strength = new Slider({ label: words.strength, from: 0, to: 1, step: 0.01, write: writeShare, take: (value) => void (settings.strength = value) })
  strength.show({ value: settings.strength })
  return [...sliders, strength, palette].map(({ element }) => element)
}

function writeShare(value: number) {
  return `${Math.round(value * 100)} %`
}

function capitalise(text: string) {
  return text[0].toUpperCase() + text.slice(1)
}
