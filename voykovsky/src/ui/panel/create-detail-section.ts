import { detailNames, findDetailStep, sameForAll, stepsOf, wasLowered, type DetailName } from '../../pick-detail'
import { createButton } from './create-button'
import { createPart } from './create-part'
import { ListRow } from './list-row'
import type { DetailControl, PanelModel, PanelSection } from './panel-section'
import { texts } from './texts'

const words = texts.detail

/** Everything that phones and laptops can draw with less, each with a list of its own. A change shows on the running page, so the rows follow what is chosen and say which parts are still being made */
export function createDetailSection({ detail }: PanelModel): PanelSection {
  const buttons = [
    createButton({ label: words.allFull, press: () => detail.change(detail.isPhone ? {} : sameForAll('full')) }),
    createButton({ label: words.allLight, press: () => detail.change(sameForAll('light')) }),
  ]
  // any choice takes back what a crash has lowered, and the note with it
  const lowered = createNote(words.lowered)
  const rows = detailNames.map((name) => new DetailRow({ name, detail }))
  const section: PanelSection = {
    page: 'picture',
    title: words.title,
    content: [
      lowered,
      ...(detail.skipped.length > 0 ? [createNote(words.skipped(detail.skipped.join(', '))), createButton({ label: words.tryAll, press: detail.tryAll })] : []),
      createNote(words.note),
      createPart({ tag: 'div', name: 'steps', children: buttons }),
      ...rows.map(({ element }) => element),
    ],
    refresh: () => {
      lowered.hidden = !wasLowered()
      for (const row of rows) row.refresh()
    },
  }
  section.refresh?.()
  return section
}

function createNote(text: string) {
  return createPart({ tag: 'p', name: 'note', text })
}

/** The list of one part with its steps */
class DetailRow {
  readonly element: HTMLElement
  private readonly name: DetailName
  private readonly detail: DetailControl
  private readonly row: ListRow
  private readonly note: string

  constructor({ name, detail }: { name: DetailName; detail: DetailControl }) {
    const { label, note, isSwitch }: { label: string; note: string; isSwitch?: boolean } = words.parts[name]
    const steps = stepsOf(name)
    const options = Object.fromEntries(steps.map((step) => [step, (isSwitch ? words.switched : words.steps)[step]]))
    this.name = name
    this.detail = detail
    this.note = note
    this.row = new ListRow({ label, options, take: (wanted) => {
      const step = steps.find((step) => step === wanted)
      if (!step) throw new Error(`${name} has no step ${wanted}`)
      detail.change({ ...detail.chosen, [name]: step })
      this.refresh()
    } })
    this.element = this.row.element
  }

  /** Shows the step that is chosen now, and a word while the picture does not show it yet */
  refresh() {
    const { name, detail, row } = this
    row.show(findDetailStep({ name, level: detail.level, chosen: detail.chosen }))
    row.tell(detail.isMaking(name) ? words.making : this.note)
  }
}
