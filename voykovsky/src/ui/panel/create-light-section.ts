import { keepLampShadows, lampShadowSteps, type LampShadowStep } from '../../pick-lamp-shadows'
import { keepMoverShadows, moverShadowSteps, type MoverShadowStep } from '../../pick-mover-shadows'
import { Choice } from './choice'
import type { PanelModel, PanelSection } from './panel-section'
import { SettingSlider } from './setting-slider'
import { texts } from './texts'

const words = texts.light
const states = ['automatic', 'on', 'off'] as const

/** Sun, sky, lamps and windows */
export function createLightSection(model: PanelModel): PanelSection {
  const { settings, lampShadows, movers } = model
  const lamps = new Choice<(typeof states)[number]>({ label: words.lamps, isLabelled: true, options: states.map((name) => ({ name, label: words.lampStates[name] })), take: (name) => settings.change({ lamps: name }) })
  const shadows = new Choice<LampShadowStep>({
    label: words.lampShadows,
    isLabelled: true,
    options: lampShadowSteps.map((name) => ({ name, label: words.lampShadowSteps[name] })),
    take: (step) => {
      lampShadows.step = step
      keepLampShadows(step)
      shadows.show(step)
    },
  })
  const traffic = new Choice<MoverShadowStep>({
    label: words.moverShadows,
    isLabelled: true,
    options: moverShadowSteps.map((name) => ({ name, label: words.moverShadowSteps[name] })),
    take: (step) => {
      movers.shadows = step
      keepMoverShadows(step)
      traffic.show(step)
    },
  })
  const [sun, sky, strength, windows] = [
    new SettingSlider({ model, name: 'sunStrength', label: words.sun, to: 2 }),
    new SettingSlider({ model, name: 'skyStrength', label: words.sky, to: 3 }),
    new SettingSlider({ model, name: 'lampStrength', label: words.lampStrength, to: 3 }),
    new SettingSlider({ model, name: 'litWindows', label: words.windows, to: 1 }),
  ]
  return {
    page: 'picture',
    title: words.title,
    content: [sun, sky, lamps, shadows, traffic, strength, windows].map(({ element }) => element),
    refresh: () => {
      lamps.show(settings.read('lamps'))
      shadows.show(lampShadows.step)
      traffic.show(movers.shadows)
      for (const slider of [sun, sky, strength, windows]) slider.refresh()
    },
  }
}
