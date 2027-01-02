import { createPart } from './create-part'

/** On or off */
export class SwitchRow {
  readonly element: HTMLElement
  private readonly box: HTMLInputElement

  constructor({ label, take }: { label: string; take: (isOn: boolean) => void }) {
    this.box = createPart({ tag: 'input', attributes: { type: 'checkbox', role: 'switch' } })
    this.box.addEventListener('change', () => take(this.box.checked))
    this.element = createPart({ tag: 'label', name: 'switch', children: [createPart({ tag: 'span', name: 'name', text: label }), this.box] })
  }

  show(isOn: boolean) {
    if (this.box.checked !== isOn) this.box.checked = isOn
  }
}
