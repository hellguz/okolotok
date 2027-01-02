import { createPart } from './create-part'

/** Buttons of which any number is pressed, each with a dot in its own colour */
export class Toggles {
  readonly element: HTMLElement
  private readonly buttons = new Map<string, HTMLButtonElement>()

  constructor({ label, options, take }: { label: string; options: { name: string; label: string; colour: string }[]; take: (choice: { name: string; isOn: boolean }) => void }) {
    const group = createPart({ tag: 'div', name: 'toggles', attributes: { role: 'group', 'aria-label': label } })
    for (const { name, label: text, colour } of options) {
      const dot = createPart({ tag: 'i' })
      dot.style.background = colour
      const button = createPart({ tag: 'button', attributes: { type: 'button', 'aria-pressed': 'true' }, children: [dot, createPart({ tag: 'span', text })] })
      button.addEventListener('click', () => take({ name, isOn: button.getAttribute('aria-pressed') !== 'true' }))
      this.buttons.set(name, button)
      group.append(button)
    }
    this.element = createPart({ tag: 'div', name: 'labelled', children: [createPart({ tag: 'span', name: 'name', text: label }), group] })
  }

  show({ name, isOn }: { name: string; isOn: boolean }) {
    const button = this.buttons.get(name)
    if (!button) throw new Error(`There is no button for ${name}`)
    if (button.getAttribute('aria-pressed') !== String(isOn)) button.setAttribute('aria-pressed', String(isOn))
  }
}
