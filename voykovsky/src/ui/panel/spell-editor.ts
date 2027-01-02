import type { Spell } from '../../weather/spell'
import { Choice } from './choice'
import { createButton } from './create-button'
import { createPart } from './create-part'
import { findStop } from './find-stop'
import { Slider } from './slider'
import { spellLengths } from './spell-lengths'
import { texts } from './texts'
import { writeDegrees } from './write-degrees'
import { writeFalling } from './write-falling'
import { writeLength } from './write-length'

const words = texts.past

interface Actions {
  change: (change: Partial<Spell>) => void
  /** By one place, -1 is earlier */
  move: (by: number) => void
  remove: () => void
  close: () => void
}

/** Everything about one block of the past */
export class SpellEditor {
  readonly element: HTMLElement
  private readonly length: Slider
  private readonly temperature: Slider
  private readonly falling: Slider
  private readonly sky: Choice<'clear' | 'clouds'>
  private readonly snow: Slider
  private readonly puddles: Slider
  private readonly earlier: HTMLButtonElement
  private readonly later: HTMLButtonElement
  private degrees = 0

  constructor({ change, move, remove, close }: Actions) {
    this.length = new Slider({ label: words.length, from: 1, to: spellLengths.length - 1, step: 1, write: (stop) => writeLength(spellLengths[stop]), take: (stop) => change({ hours: spellLengths[stop] }) })
    this.temperature = new Slider({ label: texts.weather.temperature, from: -30, to: 35, step: 1, name: 'heat', write: (value) => texts.weather.degrees(writeDegrees(value)), take: (temperature) => change({ temperature }) })
    this.falling = new Slider({ label: words.falling, from: 0, to: 1, step: 0.05, name: 'wet', write: (value) => writeFalling({ value, degrees: this.degrees }), take: (precipitation) => change({ precipitation, ...(precipitation > 0 && { openSky: 0 }) }) })
    this.sky = new Choice<'clear' | 'clouds'>({ label: words.sky, isLabelled: true, options: [{ name: 'clear', label: words.kinds.clear }, { name: 'clouds', label: words.kinds.clouds }], take: (name) => change({ openSky: name === 'clear' ? 1 : 0 }) })
    this.snow = new Slider({ label: words.lyingSnow, from: 0, to: 1, step: 0.01, write: (value) => texts.results.centimetres(String(Math.round(value * 100))), take: (snow) => change({ snow }) })
    this.puddles = new Slider({ label: words.puddles, from: 0, to: 1, step: 0.05, write: (value) => `${Math.round(value * 100)} %`, take: (puddles) => change({ puddles }) })
    this.earlier = createButton({ label: words.earlier, icon: 'left', name: 'button small', isBare: true, press: () => move(-1) })
    this.later = createButton({ label: words.later, icon: 'right', name: 'button small', isBare: true, press: () => move(1) })
    const buttons = createPart({ tag: 'div', name: 'steps', children: [this.earlier, this.later, createButton({ label: words.remove, icon: 'remove', press: remove }), createButton({ label: words.done, press: close })] })
    this.element = createPart({ tag: 'div', name: 'editor', children: [this.length.element, this.falling.element, this.temperature.element, this.sky.element, this.snow.element, this.puddles.element, buttons] })
    this.element.hidden = true
    this.element.addEventListener('keydown', (event) => leave({ event, close }))
  }

  show({ spell, isFirst, isLast }: { spell: Spell | undefined; isFirst: boolean; isLast: boolean }) {
    this.element.hidden = !spell
    if (!spell) return
    const { hours, temperature, precipitation, openSky, snow, puddles } = spell
    const isStart = hours === 0
    this.degrees = temperature
    this.length.show({ value: findStop(hours) })
    this.temperature.show({ value: temperature })
    this.falling.show({ value: precipitation })
    this.falling.rewrite()
    this.sky.show(openSky > 0.5 ? 'clear' : 'clouds')
    this.snow.show({ value: snow })
    this.puddles.show({ value: puddles })
    for (const { element } of [this.length, this.temperature, this.falling]) element.hidden = isStart
    this.sky.element.hidden = isStart || precipitation > 0
    for (const { element } of [this.snow, this.puddles]) element.hidden = !isStart
    this.earlier.disabled = isFirst
    this.later.disabled = isLast
  }
}

function leave({ event, close }: { event: KeyboardEvent; close: () => void }) {
  if (event.key !== 'Escape') return
  event.stopPropagation()
  close()
}
