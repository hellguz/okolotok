import { readSlider } from '../../weather/read-slider'
import { resultSliders } from '../../weather/weather-by-hand'
import { createButton } from './create-button'
import { createPart } from './create-part'
import type { PanelModel, PanelSection } from './panel-section'
import { Slider } from './slider'
import { texts } from './texts'

const words = texts.overrides
const names: Record<string, string> = words.names

/** For tests: sets what normally follows from the weather */
export function createOverridesSection({ settings, weather }: PanelModel): PanelSection {
  const rows = resultSliders.map(({ name, label, from, to, step }) => ({ name, slider: new Slider({ label: names[name] ?? label, from, to, step, isTyped: true, write: (value) => value.toFixed(2), take: (value) => weather.setResults({ [name]: value }), release: () => weather.setResults({ [name]: 'automatic' }) }) }))
  const release = createButton({ label: words.all, name: 'automatic', press: () => weather.setResults(Object.fromEntries(rows.map(({ name }) => [name, 'automatic']))) })
  return {
    page: 'advanced',
    title: words.title,
    content: [createPart({ tag: 'p', name: 'note', text: words.note }), release, ...rows.map(({ slider }) => slider.element)],
    refresh: () => {
      for (const { name, slider } of rows) {
        const value = settings.read(name)
        slider.show(value === 'automatic' ? { value: readSlider({ name, state: weather.state }), isAutomatic: true } : { value })
      }
      release.hidden = rows.every(({ name }) => settings.read(name) === 'automatic')
    },
  }
}
