import type { PanelModel, PanelSection } from './panel-section'
import { SettingSlider } from './setting-slider'
import { texts } from './texts'
import { writeNumber as write } from './write-number'

const words = texts.picture

/** Exposure, colours, shadows and air */
export function createPictureSection(model: PanelModel): PanelSection {
  const shared = { model, isTyped: true, write }
  const sliders = [
    new SettingSlider({ ...shared, name: 'exposure', label: words.exposure, from: 0.2, to: 3 }),
    new SettingSlider({ ...shared, name: 'shadeAdaptation', label: words.shade, to: 1 }),
    new SettingSlider({ ...shared, name: 'contrast', label: words.contrast, from: 0.8, to: 1.6 }),
    new SettingSlider({ ...shared, name: 'saturation', label: words.saturation, to: 1.6 }),
    new SettingSlider({ ...shared, name: 'shadowSoftness', label: words.shadows, to: 0.5 }),
    new SettingSlider({ ...shared, name: 'occlusion', label: words.corners, to: 1 }),
    new SettingSlider({ ...shared, name: 'haze', label: words.haze, to: 0.006, step: 0.0001 }),
    new SettingSlider({ ...shared, name: 'cloudDensity', label: words.cloudDensity, to: 1 }),
  ]
  return { page: 'picture', title: words.title, content: sliders.map(({ element }) => element), refresh: () => sliders.forEach((slider) => slider.refresh()) }
}
