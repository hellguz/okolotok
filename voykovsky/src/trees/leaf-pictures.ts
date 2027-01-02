import type { Background } from '../background/background'
import type { EnvironmentSettings } from '../environment/environment'
import type { LeafLevel } from '../materials/draw-leaf-picture'
import { findFoliage } from './find-foliage'
import { treeSpecies } from './tree-species'

/** The two leaf pictures of a species */
export interface DrawnLeaves { spray: LeafLevel[]; clump: LeafLevel[] }

/** Draws the leaves of the first season beside the page, as they take it more than a second */
export class LeafPictures {
  private background: Background
  /** By species and state of the leaves */
  private asked = new Map<string, Promise<DrawnLeaves>>()

  constructor(background: Background) {
    this.background = background
  }

  /** The pictures of all species that carry leaves at the date of the settings, by their names. Asked for early, they are ready by the time the forest needs them; what has been asked for is not drawn again */
  async draw(settings: EnvironmentSettings) {
    const leafy = Object.entries(treeSpecies).map(([name, species]) => ({ name, foliage: findFoliage({ species, settings }) })).filter(({ foliage }) => foliage.share > 0)
    const drawn = await Promise.all(leafy.map(async ({ name, foliage }) => {
      const key = `${name} ${JSON.stringify(foliage)}`
      const pictures = this.asked.get(key) ?? this.ask({ name, foliage })
      this.asked.set(key, pictures)
      return { name, pictures: await pictures }
    }))
    return new Map(drawn.map(({ name, pictures }) => [name, pictures]))
  }

  /** The same pictures for good: they are forgotten here, as together they fill more than a hundred megabytes */
  async take(settings: EnvironmentSettings) {
    const drawn = await this.draw(settings)
    this.asked.clear()
    return drawn
  }

  private async ask(look: { name: string; foliage: ReturnType<typeof findFoliage> }): Promise<DrawnLeaves> {
    const [spray, clump] = await Promise.all([this.background.run('leafPicture', { ...look, kind: 'spray' }), this.background.run('leafPicture', { ...look, kind: 'clump' })])
    return { spray, clump }
  }
}
