import { keepLevel, levels, readWantedLevel } from '../../pick-level'
import { keepSharpness, sharpnessRange } from '../../pick-sharpness'
import { keepSmoothing } from '../../pick-smoothing'
import { ListRow } from './list-row'
import type { PanelModel, PanelSection } from './panel-section'
import { Slider } from './slider'
import { SwitchRow } from './switch-row'
import { texts } from './texts'

const words = texts.speed

/** What makes the picture sharper or faster; all of it is remembered for the next visit */
export function createSpeedSection({ pipeline, adaptive, detail }: PanelModel): PanelSection {
  const smoothing = new ListRow({ label: words.smoothing, options: words.smoothings, take: (name) => void changeSmoothing({ pipeline, smoothing, name }) })
  smoothing.show(pipeline.smoothing)
  const sharpness = new Slider({ label: words.sharpness, from: sharpnessRange.from * 100, to: sharpnessRange.to * 100, step: sharpnessRange.step * 100, write: (percent) => `${percent} %`, take: (percent) => changeSharpness({ pipeline, adaptive, percent }) })
  const follows = new SwitchRow({
    label: words.follows,
    take: (isFollowing) => {
      adaptive.isOn = isFollowing
      keepSharpness({ scale: pipeline.chosenScale, isFollowing })
    },
  })
  const level = new ListRow({ label: words.detail, options: words.levels, take: (name) => takeLevel({ detail, name }) })
  level.show(readWantedLevel())
  return {
    page: 'picture',
    title: words.title,
    isOpen: true,
    content: [smoothing.element, sharpness.element, follows.element, ...(detail.isPhone ? [] : [level.element])],
    refresh: () => {
      sharpness.show({ value: Math.round(pipeline.chosenScale * 100) })
      follows.show(adaptive.isOn)
      level.tell(detail.isBusy ? words.preparing : '')
    },
  }
}

/** The picture before stays until the chosen one is ready, so small words tell that something is happening */
async function changeSmoothing({ pipeline, smoothing, name }: { pipeline: PanelModel['pipeline']; smoothing: ListRow; name: string }) {
  keepSmoothing(name)
  smoothing.tell(words.preparing)
  await pipeline.setSmoothing(name)
  if (pipeline.smoothing === smoothing.value) smoothing.tell('')
}

function changeSharpness({ pipeline, adaptive, percent }: { pipeline: PanelModel['pipeline']; adaptive: PanelModel['adaptive']; percent: number }) {
  const scale = percent / 100
  pipeline.setScale(scale)
  keepSharpness({ scale, isFollowing: adaptive.isOn })
}

/** The parts that differ on the other level are made anew while the page runs, see live/live-detail.ts */
function takeLevel({ detail, name }: { detail: PanelModel['detail']; name: string }) {
  const level = levels.find((level) => level === name)
  if (!level) throw new Error(`There is no level of detail called ${name}`)
  keepLevel(level)
  void detail.changeLevel()
}
