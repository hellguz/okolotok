import { createButton } from './create-button'
import { createPart } from './create-part'
import type { PanelModel, PanelSection } from './panel-section'
import { showText } from './show-text'
import { texts } from './texts'

const words = texts.settings

/** Hands over everything that is set, or starts again */
export function createSettingsSection({ settings, weather, view }: PanelModel): PanelSection {
  const answer = createPart({ tag: 'p', name: 'note', attributes: { role: 'status' } })
  const reset = () => {
    weather.pause()
    settings.reset()
    void view.reset()
  }
  const buttons = [
    createButton({ label: words.link, press: () => void copy({ text: writeLink({ weather, view }), answer }) }),
    createButton({ label: words.copy, press: () => void copy({ text: settings.write(), answer }) }),
    createButton({ label: words.reset, press: reset }),
  ]
  return { page: 'advanced', title: words.title, isOpen: true, content: [createPart({ tag: 'div', name: 'steps', children: buttons }), answer] }
}

/** Browsers may refuse, for example on a page without https */
async function copy({ text, answer }: { text: string; answer: HTMLElement }) {
  try {
    await navigator.clipboard.writeText(text)
    showText({ part: answer, text: words.copied })
  } catch {
    showText({ part: answer, text: words.failed })
  }
}

/** The page with date and weather of now, in the look and view of now */
function writeLink({ weather, view }: Pick<PanelModel, 'weather' | 'view'>) {
  const address = new URL(location.href)
  const look = address.searchParams.get('look')
  const params = weather.writeAddress()
  if (look) params.set('look', look)
  view.writeTo(params)
  address.search = params.toString()
  return address.href
}
