import type { WebGPURenderer } from 'three/webgpu'
import { config } from '../config'
import { LookPicture, type Finished } from './look-picture'
import { looks, realistic, type LookSettings } from './looks'

/** What the sliders of each look were set to; another kind of anti-aliasing goes on with the same values */
const chosen = new Map<string, LookSettings>()

/** The looks that were shown so far on top of one finished picture */
export class LookPictures {
  private readonly renderer: WebGPURenderer
  private readonly source: Finished
  private readonly pictures = new Map<string, LookPicture>()
  /** A look that is chosen twice while it compiles must still only be shown afterwards */
  private readonly compiled = new Map<string, Promise<void>>()

  constructor({ renderer, source }: { renderer: WebGPURenderer; source: Finished }) {
    this.renderer = renderer
    this.source = source
  }

  get(name: string) {
    return this.pictures.get(name)
  }

  /** Resolves once the look can be shown */
  async prepare(name: string) {
    if (name !== realistic && !this.compiled.has(name)) this.compiled.set(name, this.create(name))
    await this.compiled.get(name)
  }

  async dispose() {
    await Promise.allSettled(this.compiled.values())
    for (const picture of this.pictures.values()) picture.dispose()
  }

  private create(name: string) {
    const look = looks[name]
    if (!look) throw new Error(`There is no look ${name}`)
    // a measured setting only belongs to the look it was asked for
    const { name: configured, ...values } = config.look
    const settings = chosen.get(name) ?? { ...look.settings, ...(name === configured ? values : {}) }
    chosen.set(name, settings)
    const picture = new LookPicture({ look, source: this.source, settings })
    this.pictures.set(name, picture)
    return picture.prepare(this.renderer)
  }
}
