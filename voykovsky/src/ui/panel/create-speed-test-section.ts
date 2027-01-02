import { createButton } from './create-button'
import { createPart } from './create-part'
import type { PanelSection } from './panel-section'
import { texts } from './texts'

const words = texts.speedTest

/** One button that starts the speed test of measure/speed-test.ts */
export function createSpeedTestSection({ start }: { start: () => void }): PanelSection {
  return { page: 'advanced', title: words.title, content: [createButton({ label: words.press, press: start }), createPart({ tag: 'p', name: 'note', text: words.more })] }
}
