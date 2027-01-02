import type { Movers } from '../../movers/movers'
import type { AdaptivePicture } from '../../rendering/adaptive-picture'
import type { LampShadows } from '../../rendering/lamp-shadows'
import type { ScaledPipeline } from '../../rendering/scaled-pipeline'
import type { ChosenDetail, DetailName } from '../../pick-detail'
import type { PanelSettings } from './panel-settings'
import type { ViewTools } from '../../view-modes/view-tools'
import type { Weather } from '../../weather/weather'

/** How much of everything this device draws; level and chosen follow every change, see live/live-detail.ts */
export interface DetailControl {
  isPhone: boolean
  level: string
  chosen: ChosenDetail
  /** Steps of the start that crashed this phone and are left out */
  skipped: readonly string[]
  /** Keeps the choice and shows it while the page runs */
  change: (chosen: ChosenDetail) => void
  /** Call after another level was kept; the parts that differ are made anew while the page runs */
  changeLevel: () => Promise<void>
  /** While the picture does not show everything that was chosen, and the same for one part */
  isBusy: boolean
  isMaking: (name: DetailName) => boolean
  /** Loads the page again with what was left out */
  tryAll: () => void
}

/** What sections read and change */
export interface PanelModel {
  settings: PanelSettings
  weather: Weather
  adaptive: Pick<AdaptivePicture, 'isOn'>
  lampShadows: Pick<LampShadows, 'step'>
  movers: Pick<Movers, 'shadows'>
  pipeline: Pick<ScaledPipeline, 'looks' | 'smoothing' | 'setSmoothing' | 'chosenScale' | 'setScale'>
  view: ViewTools
  detail: DetailControl
}

/** The first page and the levels behind it */
export type PageName = 'home' | 'weather' | 'picture' | 'advanced'

/** The moment that the first page shows on top, and a word about the other pages */
export interface PanelStatus {
  element: HTMLElement
  refresh: () => void
  /** Empty when there is nothing to tell */
  tellAbout: (page: PageName) => string
}

/** One block of the panel. To add one, give it to addSection() of the panel */
export interface PanelSection {
  /** home is what opens; weather, picture and advanced are one tap further, the last two with folds */
  page: PageName
  title: string
  /** Hides the title; it is still read out */
  isUntitled?: boolean
  /** On the pages with folds: open from the start */
  isOpen?: boolean
  /** Next to the title, not for folded sections */
  extra?: Node
  content: Node[]
  /** Called up to 4 times a second while the page can be seen; it must touch only what changed */
  refresh?: () => void
}
