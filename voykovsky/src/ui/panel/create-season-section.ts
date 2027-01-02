import type { WeatherAmounts } from '../../weather/weather-amounts'
import { Choice } from './choice'
import type { PanelModel, PanelSection } from './panel-section'
import { Slider } from './slider'
import { texts } from './texts'

const words = texts.season
const states = ['by date', 'none', 'opening', 'full'] as const
const amounts: [keyof WeatherAmounts, string][] = [['leavesAmount', words.litter], ['dirtAmount', words.mud], ['snowDirtAmount', words.snowDirt], ['fluffAmount', words.fluff], ['pollenAmount', words.pollen]]

/** How strongly the season shows; date and weather still decide when */
export function createSeasonSection({ settings, weather }: PanelModel): PanelSection {
  const leaves = new Choice<(typeof states)[number]>({ label: words.leaves, isLabelled: true, options: states.map((name) => ({ name, label: words.leafStates[name] })), take: (name) => settings.change({ leaves: name }) })
  const sliders = amounts.map(([name, label]) => ({ name, slider: new Slider({ label, from: 0, to: 3, step: 0.05, write: writeAmount, take: (value) => weather.setAmounts({ [name]: value }), release: () => weather.setAmounts({ [name]: 1 }) }) }))
  return {
    page: 'picture',
    title: words.title,
    content: [leaves.element, ...sliders.map(({ slider }) => slider.element)],
    refresh: () => {
      leaves.show(settings.read('leaves'))
      for (const { name, slider } of sliders) slider.show({ value: settings.read(name), isAutomatic: settings.read(name) === 1 })
    },
  }
}

function writeAmount(value: number) {
  if (value === 0) return words.none
  return value === 1 ? words.usual : `× ${Math.round(value * 100) / 100}`
}
