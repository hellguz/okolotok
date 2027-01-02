import { keepSharpness, sharpnessRange } from '../../pick-sharpness'
import { createButton } from './create-button'
import { createPart } from './create-part'
import type { PanelModel, PanelSection } from './panel-section'
import { showText } from './show-text'
import { texts } from './texts'

const words = texts.smoother
/** Sharpness of the smoother picture; it has about a third of the pixels */
const smoothScale = 0.6

/** One button for phones that are too slow for every pixel; it says what it lowers and takes it back */
export function createSmootherSection({ pipeline, adaptive }: PanelModel): PanelSection {
  const note = createPart({ tag: 'p', name: 'note', attributes: { role: 'status' } })
  const button = createButton({ label: words.press, press: () => {
    const scale = pipeline.chosenScale > smoothScale ? smoothScale : sharpnessRange.to
    pipeline.setScale(scale)
    keepSharpness({ scale, isFollowing: adaptive.isOn })
    show({ pipeline, button, note })
  } })
  return {
    page: 'picture',
    title: words.title,
    isOpen: true,
    content: [button, note, createPart({ tag: 'p', name: 'note', text: words.more })],
    refresh: () => show({ pipeline, button, note }),
  }
}

function show({ pipeline, button, note }: { pipeline: Pick<PanelModel['pipeline'], 'chosenScale'>; button: HTMLElement; note: HTMLElement }) {
  const isSmooth = pipeline.chosenScale <= smoothScale
  showText({ part: button, text: isSmooth ? words.undo : words.press })
  showText({ part: note, text: isSmooth ? words.isSmooth : words.isSharp(Math.round(pipeline.chosenScale * 100)) })
}
