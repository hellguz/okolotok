import { EqualDepth, LessEqualDepth, LinearMipmapLinearFilter, LinearMipmapNearestFilter, type Material, type Node, type Texture } from 'three/webgpu'
import { uniform } from 'three/tsl'
import { leafAlphaTest } from './draw-leaf-picture'

/** The lit material of leaves and the small one that finds their depth before it; isFar for the clumps of distant crowns */
interface Pair { lit: Material & { opacityNode: Node | null }; depth: Material & { opacityNode: Node | null; lights: boolean }; isFar: boolean }

/** What can change about the leaves of trees while the page runs, so that a device can compare: leaves that are drawn depth first (config.treeCost.leavesFirst) can go back to one pass, their depth pass can carry the lights along again, and their pictures can be read in other ways */
class LeafPasses {
  /** Mipmap levels by which the pictures of leaves are read coarser; only shows what their sharp reads cost, and softens the crowns */
  readonly blur = uniform(0)
  /** Leaf clusters of distant crowns whose way out of the crown points away from the eye by more than this cosine are left out; above 1 keeps all */
  readonly backCut = uniform(2)
  /** How much more opaque the flat cards of the nearest leaves are: a card without its fold is a little smaller, and this gives the leaves on it the cover back */
  readonly flatGain = uniform(1)
  private pairs: Pair[] = []
  private maps: Texture[] = []

  add(pair: Pair) {
    this.pairs.push(pair)
  }

  addMaps(maps: Texture[]) {
    this.maps.push(...maps)
  }

  /** Lets go of these pictures of leaves and forgets the pairs of these lit materials, when the trees that had them are gone */
  forget({ maps, materials }: { maps: Texture[]; materials: Material[] }) {
    for (const map of maps) map.dispose()
    this.maps = this.maps.filter((map) => !maps.includes(map))
    this.pairs = this.pairs.filter(({ lit }) => !materials.includes(lit))
  }

  /** False cuts the leaves out and lights them in one pass, 'near' does so for distant crowns alone, whose cards are small and many; the materials that change are compiled again */
  setFirst(first: boolean | 'near') {
    for (const { lit, depth, isFar } of this.pairs) {
      const isFirst = first === 'near' ? !isFar : first
      if (depth.visible === isFirst) continue
      depth.visible = isFirst
      lit.opacityNode = isFirst ? null : depth.opacityNode
      lit.alphaTest = isFirst ? 0 : leafAlphaTest
      lit.depthWrite = !isFirst
      lit.depthFunc = isFirst ? EqualDepth : LessEqualDepth
      lit.needsUpdate = true
    }
  }

  /** False builds the depth pass with all lights again, as it was; it is compiled again */
  setBare(isBare: boolean) {
    for (const { depth } of this.pairs) {
      if (depth.lights === !isBare) continue
      depth.lights = !isBare
      depth.needsUpdate = true
    }
  }

  /** share as in config.treeCost.leafBackCut */
  setBackCut(share: number) {
    this.backCut.value = share > 0 ? 1 - share : 2
  }

  /** reads are those of a leaf seen from the side, and blends says whether two sizes of the picture are mixed; the pictures are sent to the graphics chip again */
  setReads({ reads, blends }: { reads: number; blends: boolean }) {
    const filter = blends ? LinearMipmapLinearFilter : LinearMipmapNearestFilter
    for (const map of this.maps) {
      if (map.anisotropy === reads && map.minFilter === filter) continue
      map.anisotropy = reads
      map.minFilter = filter
      map.needsUpdate = true
    }
  }
}

export const leafPasses = new LeafPasses()
