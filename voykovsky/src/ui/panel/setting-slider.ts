import type { EnvironmentSettings } from '../../environment/environment'
import type { PanelModel } from './panel-section'
import { Slider } from './slider'

type NumberName = { [Name in keyof EnvironmentSettings]: EnvironmentSettings[Name] extends number ? Name : never }[keyof EnvironmentSettings]

/** A slider for one number of the settings */
export class SettingSlider {
  readonly element: HTMLElement
  private readonly slider: Slider
  private readonly name: NumberName
  private readonly model: PanelModel

  constructor({ model, name, label, to, from = 0, step = 0.01, write = writeShare, isTyped }: { model: PanelModel; name: NumberName; label: string; to: number; from?: number; step?: number; write?: (value: number) => string; isTyped?: boolean }) {
    this.model = model
    this.name = name
    this.slider = new Slider({ label, from, to, step, isTyped, write, take: (value) => model.settings.change({ [name]: value }) })
    this.element = this.slider.element
  }

  refresh() {
    this.slider.show({ value: this.model.settings.read(this.name) })
  }
}

function writeShare(value: number) {
  return `${Math.round(value * 100)} %`
}
