import { type ChosenPeople, peopleRange } from '../../pick-people'
import type { PanelSection } from './panel-section'
import { Slider } from './slider'
import { SwitchRow } from './switch-row'
import { texts } from './texts'

const words = texts.people

/** Whether people walk through the area, and how many. people is what is chosen at the start; take gets every change */
export function createPeopleSection({ people: { isOn, share }, take }: { people: ChosenPeople; take: (people: ChosenPeople) => void }): PanelSection {
  const chosen: ChosenPeople = { isOn, share }
  const { from, to, step } = peopleRange
  const count = new Slider({
    label: words.count, from: from * 100, to: to * 100, step: step * 100, write: (percent) => `${percent} %`,
    take: (percent) => {
      chosen.share = percent / 100
      take(chosen)
    },
  })
  const walks = new SwitchRow({
    label: words.title,
    take: (isWalking) => {
      chosen.isOn = isWalking
      count.element.hidden = !isWalking
      take(chosen)
    },
  })
  walks.show(isOn)
  count.show({ value: Math.round(share * 100) })
  count.element.hidden = !isOn
  return { page: 'advanced', title: words.title, content: [walks.element, count.element] }
}
