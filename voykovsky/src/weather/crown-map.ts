import { DataTexture, LinearFilter, MathUtils, RGFormat, UnsignedByteType } from 'three/webgpu'
import { uniform } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { findFoliage } from '../trees/find-foliage'
import { treeSpecies, type TreeSpecies } from '../trees/tree-species'
import type { Area } from '../world/area'
import { crownBottom, crownRange, crownReach, crownSize } from './crown-size'

/** Metres of a tree below which its leaves are bushes, under which nobody stands */
const bush = 4
/** Metres from the ground to the lowest branches of trees along paths */
const clearance = 2.2
/** Share of the rain that a dense crown keeps off while its leaves are still dry, that a loose one does, and that bare twigs do */
const keeps = { dense: 0.93, loose: 0.7, bare: 0.07 }
/** Seconds in which a downpour fills a crown, in which it drips dry after the rain, and in which dripping follows */
const [filling, drying, following] = [150, 300, 8]
const loose = new Set(['birch', 'pine', 'forest-pine', 'larch', 'poplar', 'topped-poplar', 'lombardy-poplar'])

/** Where crowns keep rain off, as a picture seen from above that is drawn again only when the leaves change: in red how much they keep off, in green the height of their lowest branches */
export class CrownMap {
  readonly texture = createPicture()
  /** How much water the leaves hold: 1 lets more through */
  readonly filled = uniform(0)
  /** How many of the places in the crowns drip */
  readonly dripping = uniform(0)
  private readonly environment: Environment
  private readonly trees: Area['trees']
  private readonly heightAt: (spot: { x: number; z: number }) => number
  private shown = ''
  private hasBegun = false

  constructor({ environment, trees, heightAt }: { environment: Environment; trees: Area['trees']; heightAt: (spot: { x: number; z: number }) => number }) {
    this.environment = environment
    this.trees = trees.filter(([, , , height]) => height >= bush)
    this.heightAt = heightAt
  }

  update({ rain, wetness, seconds }: { rain: number; wetness: number; seconds: number }) {
    const { filled, dripping } = this
    // a scene that opens in the rain or just after it has had that rain for a while
    if (!this.hasBegun) filled.value = dripping.value = wetness
    this.hasBegun = true
    filled.value = rain > 0.05 ? Math.min(filled.value + (seconds * Math.min(rain, 1) ** 0.8) / filling, 1) : Math.max(filled.value - seconds / drying, 0)
    const goal = rain > 0.05 ? MathUtils.lerp(0.35, 1, filled.value) * Math.min(rain * 3, 1) ** 0.5 : filled.value ** 1.5
    dripping.value = goal + (dripping.value - goal) * Math.exp(-seconds / following)
    if (filled.value > 0) this.follow()
  }

  private follow() {
    const { month, day, leaves } = this.environment.settings
    const wanted = `${month} ${day} ${leaves}`
    if (wanted === this.shown) return
    this.shown = wanted
    this.draw()
  }

  private draw() {
    const { data } = this.texture.image
    if (!data) throw new Error('The picture of the crowns has no pixels')
    data.fill(0)
    const { settings } = this.environment
    const kept = new Map(Object.entries(treeSpecies).map(([name, species]) => [name, findKept({ name, species, settings })]))
    for (const [name, x, z, height, radius] of this.trees) {
      const [share, species] = [kept.get(name), treeSpecies[name]]
      if (share === undefined) throw new Error(`No species ${name}`)
      const ground = this.heightAt({ x, z })
      const low = Math.max(species.crownBase * height, Math.min(clearance, height * 0.5))
      const wide = species.crownWidest * (height - low) * 0.6
      const [left, top, reach] = [x + crownReach, z + crownReach, radius + 1.5]
      for (let row = Math.max(Math.floor(top - reach), 0); row <= Math.min(top + reach, crownSize - 1); row++) {
        for (let column = Math.max(Math.floor(left - reach), 0); column <= Math.min(left + reach, crownSize - 1); column++) {
          const out = Math.hypot(column + 0.5 - left, row + 0.5 - top) / radius
          const at = (row * crownSize + column) * 2
          const open = (1 - data[at] / 255) * (1 - share * MathUtils.smoothstep(1.08 - out, 0, 0.35))
          const under = MathUtils.clamp((ground + low + wide * Math.min(out, 1) ** 2 - crownBottom) / crownRange, 0, 1) * 255
          data[at] = Math.round((1 - open) * 255)
          data[at + 1] = data[at + 1] === 0 ? under : Math.min(data[at + 1], under)
        }
      }
    }
    this.texture.needsUpdate = true
  }
}

function findKept({ name, species, settings }: { name: string; species: TreeSpecies; settings: Environment['settings'] }) {
  const { share, size } = findFoliage({ species, settings })
  return MathUtils.lerp(keeps.bare, loose.has(name) ? keeps.loose : keeps.dense, share * size)
}

function createPicture() {
  const picture = new DataTexture(new Uint8Array(crownSize * crownSize * 2), crownSize, crownSize, RGFormat, UnsignedByteType)
  picture.minFilter = LinearFilter
  picture.magFilter = LinearFilter
  picture.needsUpdate = true
  return picture
}
