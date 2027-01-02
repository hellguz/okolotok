import type { SceneLayers } from '../layers/scene-layers'
import { textureScale } from '../materials/texture-scale'
import { isViewMode } from './is-view-mode'
import type { SceneViews } from './scene-views'

const usual = { mode: 'normal', wire: 'off', colours: 'kinds' } as const
const params = ['mode', 'wire', 'lines', 'hide', 'textures'] as const

/** All that changes how the scene is shown for checking it: view mode, wireframe, layers and texture size. Keeps itself in the address */
export class ViewTools {
  readonly views: SceneViews
  readonly layers: SceneLayers

  constructor({ views, layers }: { views: SceneViews; layers: SceneLayers }) {
    this.views = views
    this.layers = layers
  }

  get isUsual() {
    return this.listParams().every(([, value]) => value === '')
  }

  draw(drawUsual: () => void) {
    this.layers.draw(() => this.views.draw(drawUsual))
  }

  /** Call after any change of views, layers or textureScale; ends when the picture shows it */
  async apply() {
    textureScale.apply()
    this.keepInAddress()
    await this.views.apply()
  }

  /** Back to the normal picture */
  async reset() {
    Object.assign(this.views.settings, usual)
    for (const { name } of this.layers.list) this.layers.show({ name, isShown: true })
    textureScale.reset()
    await this.apply()
  }

  /** Adds what differs from the normal picture */
  writeTo(address: URLSearchParams) {
    for (const [name, value] of this.listParams()) {
      if (value) address.set(name, value)
      else address.delete(name)
    }
  }

  /** Shows what the address asks for; unknown names are left out */
  async read(address: URLSearchParams) {
    const [mode, wire, lines, hidden, sizes] = params.map((name) => address.get(name) ?? '')
    if (!mode && !wire && !hidden && !sizes) return
    const { settings } = this.views
    if (isViewMode(mode)) settings.mode = mode
    if (wire === 'over' || wire === 'only') settings.wire = wire
    if (lines === 'black') settings.colours = 'black'
    if (/^[0-9a-f]{6}$/i.test(lines)) Object.assign(settings, { colours: 'own', colour: `#${lines}` })
    for (const { name } of this.layers.list) if (hidden.split(',').includes(name)) this.layers.show({ name, isShown: false })
    textureScale.read(sizes)
    await this.apply()
  }

  private listParams(): [string, string][] {
    const { mode, wire, colours, colour } = this.views.settings
    const lines = wire === 'off' || colours === 'kinds' ? '' : colours === 'black' ? 'black' : colour.slice(1)
    return [['mode', mode === 'normal' ? '' : mode], ['wire', wire === 'off' ? '' : wire], ['lines', lines], ['hide', this.layers.hiddenNames.join()], ['textures', textureScale.write()]]
  }

  /** Loading the page again, or sharing its address, shows the same */
  private keepInAddress() {
    const address = new URL(location.href)
    this.writeTo(address.searchParams)
    if (address.href !== location.href) history.replaceState(history.state, '', address)
  }
}
