import { createPart } from './create-part'
import { showText } from './show-text'

/** A native list for choices with long names */
export class ListRow {
  readonly element: HTMLElement
  private readonly list: HTMLSelectElement
  private readonly note = createPart({ tag: 'small' })

  constructor({ label, options, take, isBare = false }: { label: string; options: Record<string, string>; take: (name: string) => void; isBare?: boolean }) {
    this.list = createPart({ tag: 'select', attributes: { 'aria-label': label }, children: Object.entries(options).map(([value, text]) => createPart({ tag: 'option', text, attributes: { value } })) })
    this.list.addEventListener('change', () => take(this.list.value))
    this.element = isBare ? this.list : createPart({ tag: 'div', name: 'labelled', children: [createPart({ tag: 'span', name: 'name', text: label, children: [this.note] }), this.list] })
  }

  get value() {
    return this.list.value
  }

  show(name: string) {
    if (this.list.value !== name && document.activeElement !== this.list) this.list.value = name
  }

  /** A few small words next to the name */
  tell(text: string) {
    showText({ part: this.note, text })
  }
}
