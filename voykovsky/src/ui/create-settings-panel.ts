import type { Environment } from '../environment/environment'
import { realistic } from '../looks/looks'
import type { LookSwitch } from '../looks/look-switch'
import type { Movers } from '../movers/movers'
import type { AdaptivePicture } from '../rendering/adaptive-picture'
import type { LampShadows } from '../rendering/lamp-shadows'
import type { ScaledPipeline } from '../rendering/scaled-pipeline'
import type { ViewTools } from '../view-modes/view-tools'
import type { Weather } from '../weather/weather'
import { createDateSection } from './panel/create-date-section'
import { createDetailSection } from './panel/create-detail-section'
import { createLightSection } from './panel/create-light-section'
import { createLookSection } from './panel/create-look-section'
import { createOverridesSection } from './panel/create-overrides-section'
import { createPastSection } from './panel/create-past-section'
import { createPictureSection } from './panel/create-picture-section'
import { createResultsSection } from './panel/create-results-section'
import { createScenesSection } from './panel/create-scenes-section'
import { createSeasonSection } from './panel/create-season-section'
import { createSettingsSection } from './panel/create-settings-section'
import { createSmootherSection } from './panel/create-smoother-section'
import { createSpeedSection } from './panel/create-speed-section'
import { createStatus } from './panel/create-status'
import { createSunSection } from './panel/create-sun-section'
import { createTimeSection } from './panel/create-time-section'
import { createViewSection } from './panel/create-view-section'
import { createWeatherSection } from './panel/create-weather-section'
import { findTile } from './panel/find-tile'
import { isTyping } from './panel/is-typing'
import type { DetailControl, PanelModel } from './panel/panel-section'
import { PanelSettings } from './panel/panel-settings'
import { PanelShell } from './panel/panel-shell'
import { writeHour } from './panel/write-hour'

/** Sections in the order in which they are shown on their pages */
const sections = [
  createScenesSection, createTimeSection,
  createWeatherSection, createDateSection,
  createSmootherSection, createSpeedSection, createLightSection, createLookSection, createPictureSection, createSeasonSection, createDetailSection,
  createSettingsSection, createResultsSection, createPastSection, createSunSection, createViewSection, createOverridesSection,
]

/** Scenes, time and season first, then weather, picture and the rest, each one tap further; the G key and the button Settings open and close it. Give a PanelSection to addSection() for more controls */
export function createSettingsPanel({ environment, weather, adaptive, lampShadows, movers, pipeline, view, detail }: { environment: Environment; weather: Weather; adaptive: Pick<AdaptivePicture, 'isOn'>; lampShadows: Pick<LampShadows, 'step'>; movers: Pick<Movers, 'shadows'>; pipeline: Pick<ScaledPipeline, 'looks' | 'smoothing' | 'setSmoothing' | 'chosenScale' | 'setScale'>; view: ViewTools; detail: DetailControl }) {
  const model: PanelModel = { settings: new PanelSettings({ environment }), weather, adaptive, lampShadows, movers, pipeline, view, detail }
  const shell = new PanelShell({ status: createStatus(model) })
  const controller = new AbortController()
  for (const createSection of sections) {
    if (createSection !== createSmootherSection || detail.isPhone) shell.addSection(createSection(model))
  }
  const { looks } = pipeline
  looks.onChosen = () => {
    keepInAddress(looks.name)
    shell.refresh()
  }
  window.addEventListener('keydown', (event) => step({ event, looks }), { signal: controller.signal })
  environment.onChange(() => showFace({ shell, weather }))
  showFace({ shell, weather })
  return {
    addSection: shell.addSection.bind(shell),
    openAtStart: shell.openAtStart.bind(shell),
    switcher: shell.switcher,
    remove: () => {
      controller.abort()
      shell.remove()
    },
  }
}

function showFace({ shell, weather }: { shell: PanelShell; weather: Weather }) {
  shell.showFace({ icon: findTile(weather.readCauses())?.name ?? 'clear', text: writeHour(weather.date.hour) })
}

function step({ event, looks }: { event: KeyboardEvent; looks: LookSwitch }) {
  if (event.code !== 'KeyL' || event.repeat || event.ctrlKey || event.metaKey || isTyping(event.target)) return
  void looks.next()
}

/** Loading the page again, or sharing its address, shows the same look */
function keepInAddress(name: string) {
  const address = new URL(location.href)
  if (name === realistic) address.searchParams.delete('look')
  else address.searchParams.set('look', name)
  history.replaceState(history.state, '', address)
}
