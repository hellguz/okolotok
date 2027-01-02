import type { TramKinds } from '../../trams/moves/plan-day'
import { Choice } from './choice'
import type { PanelSection } from './panel-section'
import { texts } from './texts'

const words = texts.trams

/** Which trams run: modern ones, old ones or both */
export function createTramsSection({ kinds, take }: { kinds: TramKinds; take: (kinds: TramKinds) => void }): PanelSection {
  const choice = new Choice<TramKinds>({ label: words.title, options: [{ name: 'both', label: words.both }, { name: 'modern', label: words.modern }, { name: 'old', label: words.old }], take: (chosen) => {
    choice.show(chosen)
    take(chosen)
  } })
  choice.show(kinds)
  return { page: 'advanced', title: words.title, content: [choice.element] }
}
