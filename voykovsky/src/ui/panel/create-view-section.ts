import { textureScale } from '../../materials/texture-scale'
import { isViewMode } from '../../view-modes/is-view-mode'
import type { WireColours, WireKind } from '../../view-modes/scene-views'
import { viewModes, type ViewMode, type ViewModeLook } from '../../view-modes/view-mode-list'
import type { ViewTools } from '../../view-modes/view-tools'
import { Choice } from './choice'
import { ColourKey } from './colour-key'
import { createButton } from './create-button'
import { createPart } from './create-part'
import type { PanelModel, PanelSection } from './panel-section'
import { Slider } from './slider'
import { texts } from './texts'
import { Toggles } from './toggles'

const words = texts.view
const scaleGroups = ['all', 'walls', 'ground', 'bark'] as const
/** Doublings to both sides of the real size */
const mostDoublings = 3

/** Other ways to look at the scene, for checking it */
export function createViewSection({ view }: PanelModel): PanelSection {
  const { settings } = view.views
  const back = createButton({ label: words.back, name: 'automatic', press: () => void view.reset() })
  const modes = new Choice<ViewMode>({ label: words.mode, name: 'looks modes', options: Object.entries(viewModes).flatMap(([name, { swatch }]) => (isViewMode(name) ? [{ name, label: words.modes[name].label, colours: swatch }] : [])), take: (mode) => change(view, { mode }) })
  const key = new ColourKey()
  const wire = new Choice<WireKind>({ label: words.wire, isLabelled: true, options: [{ name: 'off', label: words.wires.off }, { name: 'over', label: words.wires.over }, { name: 'only', label: words.wires.only }], take: (kind) => change(view, { wire: kind }) })
  const colours = new Choice<WireColours>({ label: words.lines, options: [{ name: 'kinds', label: words.colours.kinds }, { name: 'black', label: words.colours.black }, { name: 'own', label: words.colours.own }], take: (kind) => change(view, { colours: kind }) })
  const own = createPart({ tag: 'input', attributes: { type: 'color', 'aria-label': words.colour } })
  own.addEventListener('input', () => change(view, { colours: 'own', colour: own.value }))
  const lines = createPart({ tag: 'div', name: 'lines', children: [colours.element, own] })
  const layers = new Toggles({ label: words.shown, options: view.layers.list.map(({ name, colour }) => ({ name, label: nameLayer(name), colour })), take: ({ name, isOn }) => showLayer({ view, name, isOn }) })
  const sizes = scaleGroups.map((group) => ({ group, slider: createSizeSlider({ view, group }) }))
  return {
    page: 'advanced',
    title: words.title,
    content: [back, modes.element, key.element, wire.element, lines, layers.element, createPart({ tag: 'span', name: 'name', text: words.sizes }), ...sizes.map(({ slider }) => slider.element)],
    refresh: () => {
      const { key: scale = [] }: ViewModeLook = viewModes[settings.mode]
      const { labels, note } = words.modes[settings.mode]
      back.disabled = view.isUsual
      modes.show(settings.mode)
      key.show({ colours: scale, labels, note: view.views.isWaiting ? words.preparing : note })
      wire.show(settings.wire)
      lines.hidden = settings.wire === 'off'
      colours.show(settings.colours)
      if (own.value !== settings.colour) own.value = settings.colour
      for (const { name } of view.layers.list) layers.show({ name, isOn: view.layers.isShown(name) })
      for (const { group, slider } of sizes) slider.show({ value: Math.log2(textureScale.values[group]) })
    },
  }
}

function change(view: ViewTools, wanted: Partial<ViewTools['views']['settings']>) {
  Object.assign(view.views.settings, wanted)
  void view.apply()
}

function showLayer({ view, name, isOn }: { view: ViewTools; name: string; isOn: boolean }) {
  view.layers.show({ name, isShown: isOn })
  void view.apply()
}

function createSizeSlider({ view, group }: { view: ViewTools; group: (typeof scaleGroups)[number] }) {
  return new Slider({
    label: words.groups[group],
    from: -mostDoublings,
    to: mostDoublings,
    step: 0.25,
    write: (doublings) => (doublings === 0 ? words.real : `× ${Number((2 ** doublings).toFixed(2))}`),
    take: (doublings) => {
      textureScale.values[group] = 2 ** doublings
      void view.apply()
    },
  })
}

function nameLayer(name: string) {
  const text = new Map(Object.entries(words.layers)).get(name)
  if (!text) throw new Error(`The layer ${name} has no words for the panel`)
  return text
}
