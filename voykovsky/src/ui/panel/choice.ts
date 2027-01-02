import { createIcon } from './create-icon'
import { createPart } from './create-part'
import type { IconName } from './icons'

export interface Option<Name extends string> {
  name: Name
  label: string
  icon?: IconName
  /** Colours of a palette, shown as a small stripe */
  colours?: string[]
}

/** Buttons of which one is pressed */
export class Choice<Name extends string> {
  readonly element: HTMLElement
  private readonly buttons = new Map<string, HTMLButtonElement>()
  private shown: string | undefined = undefined

  constructor({ label, options, name = 'segments', isLabelled = false, take }: { label: string; options: Option<Name>[]; name?: string; isLabelled?: boolean; take: (name: Name) => void }) {
    const group = createPart({ tag: 'div', name, attributes: { role: 'group', 'aria-label': label } })
    for (const option of options) {
      const button = createPart({ tag: 'button', attributes: { type: 'button', 'aria-pressed': 'false' } })
      if (option.icon) button.append(createIcon(option.icon))
      if (option.colours) button.append(createStripe(option.colours))
      button.append(createPart({ tag: 'span', text: option.label }))
      button.addEventListener('click', () => take(option.name))
      this.buttons.set(option.name, button)
      group.append(button)
    }
    this.element = isLabelled ? createPart({ tag: 'div', name: 'labelled', children: [createPart({ tag: 'span', name: 'name', text: label }), group] }) : group
  }

  /** Presses the button of this name, or none */
  show(name: string | undefined) {
    if (name === this.shown) return
    this.shown = name
    for (const [key, button] of this.buttons) button.setAttribute('aria-pressed', String(key === name))
  }
}

function createStripe(colours: string[]) {
  const stops = colours.map((colour, i) => `${colour} ${(i / colours.length) * 100}% ${((i + 1) / colours.length) * 100}%`)
  const stripe = createPart({ tag: 'i', name: 'stripe' })
  stripe.style.background = `linear-gradient(90deg, ${stops.join()})`
  return stripe
}
