import type { PanelModel, PanelSection } from './panel-section'
import { SettingSlider } from './setting-slider'
import { SwitchRow } from './switch-row'
import { texts } from './texts'
import { writeNumber as write } from './write-number'

const words = texts.sun

/** A sun that does not follow the clock */
export function createSunSection(model: PanelModel): PanelSection {
  const { settings } = model
  const byHand = new SwitchRow({ label: words.isByHand, take: (manualSun) => settings.change({ manualSun }) })
  const sliders = [
    new SettingSlider({ model, name: 'sunElevation', label: words.height, from: -10, to: 90, step: 0.5, write, isTyped: true }),
    new SettingSlider({ model, name: 'sunAzimuth', label: words.direction, to: 360, step: 1, write, isTyped: true }),
  ]
  return {
    page: 'advanced',
    title: words.title,
    content: [byHand.element, ...sliders.map(({ element }) => element)],
    refresh: () => {
      byHand.show(settings.read('manualSun'))
      for (const slider of sliders) {
        slider.refresh()
        slider.element.hidden = !settings.read('manualSun')
      }
    },
  }
}
