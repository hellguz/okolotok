import { type ChosenTraffic, trafficRange } from '../../pick-traffic'
import type { PanelSection } from './panel-section'
import { Slider } from './slider'
import { SwitchRow } from './switch-row'
import { texts } from './texts'

const words = texts.traffic

/** Whether cars drive through the area, and how many. traffic is what is chosen at the start; take gets every change */
export function createTrafficSection({ traffic: { isOn, density }, take }: { traffic: ChosenTraffic; take: (traffic: ChosenTraffic) => void }): PanelSection {
  const chosen: ChosenTraffic = { isOn, density }
  const { from, to, step } = trafficRange
  const count = new Slider({
    label: words.count, from: from * 100, to: to * 100, step: step * 100, write: (percent) => `${percent} %`,
    take: (percent) => {
      chosen.density = percent / 100
      take(chosen)
    },
  })
  const drives = new SwitchRow({
    label: words.title,
    take: (isDriving) => {
      chosen.isOn = isDriving
      count.element.hidden = !isDriving
      take(chosen)
    },
  })
  drives.show(isOn)
  count.show({ value: Math.round(density * 100) })
  count.element.hidden = !isOn
  return { page: 'advanced', title: words.title, content: [drives.element, count.element] }
}
