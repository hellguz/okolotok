import { createPart } from './create-part'
import { showText } from './show-text'

/** Explains a view mode: a few words, and what its colours mean */
export class ColourKey {
  readonly element: HTMLElement
  private readonly bar = createPart({ tag: 'i' })
  private readonly ends = createPart({ tag: 'div' })
  private readonly note = createPart({ tag: 'p', name: 'note', attributes: { role: 'status' } })
  private shown = ''

  constructor() {
    this.element = createPart({ tag: 'div', name: 'colour-key', children: [this.bar, this.ends, this.note] })
  }

  show({ colours, labels, note }: { colours: string[]; labels: string[]; note: string }) {
    showText({ part: this.note, text: note })
    const wanted = colours.join()
    if (wanted === this.shown) return
    this.shown = wanted
    this.bar.hidden = this.ends.hidden = colours.length === 0
    this.bar.style.background = colours.length > 0 ? `linear-gradient(90deg, ${wanted})` : ''
    this.ends.replaceChildren(...labels.map((text) => createPart({ tag: 'small', text })))
  }
}
