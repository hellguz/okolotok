import type { Background } from '../background/background'
import { findLitterSources, type LitterSources } from '../litter/find-litter-sources'
import { siteFiles } from '../storage/site-files'
import type { Area, Point2 } from '../world/area'
import type { CoverPart } from './cover-parts'
import { tileSize } from './tile-size'

const paintedParts: CoverPart[] = ['snow', 'leaves', 'maps', 'current', 'slush']

/** What snow, rain and fallen leaves need from the background: painted tiles and the map of the water. They need nothing that the page builds, so they can be asked for long before the shelter map, and each is made once */
export class CoverJobs {
  private background: Background
  private litterSources: LitterSources
  private tiles: Promise<{ part: CoverPart; pixels: Uint8Array<ArrayBuffer>; isPacked: boolean }[]> | undefined
  private water: Promise<Uint32Array> | undefined

  /** footprints are the corners of all parked cars */
  constructor({ background, area, footprints }: { background: Background; area: Area; footprints: Point2[][] }) {
    this.background = background
    this.litterSources = findLitterSources({ area, footprints })
  }

  /** Pixels of all parts of the cover tile, or packed blocks: see pack-cover-tile.ts */
  paintTiles() {
    return (this.tiles ??= this.paint())
  }

  /** Where water gathers and runs */
  unpackWater() {
    return (this.water ??= this.unpack())
  }

  /** Lets go of pixels that whoever asked for them has taken: together they are 120 MB */
  release(what: 'tiles' | 'water') {
    this[what] = undefined
  }

  private async paint() {
    const painted = await Promise.all(paintedParts.map((part) => this.background.run('coverTile', { size: tileSize, sources: this.litterSources, part })))
    this.background.finish()
    return painted.map(([{ pixels, isPacked }], i) => ({ part: paintedParts[i], pixels, isPacked }))
  }

  private async unpack() {
    const [ground, flow, course] = await Promise.all(['water-ground', 'water-flow', 'water-course'].map(loadBytes))
    const [{ pixels }] = await this.background.run('waterMap', { ground, flow, course })
    this.background.finish()
    return new Uint32Array(pixels.buffer)
  }
}

/** The file itself and not an address of it, for which a busy browser may hold up the page for seconds */
async function loadBytes(name: string) {
  const path = `data/${name}.png`
  const response = await siteFiles.load(path)
  if (!response.ok) throw new Error(`${path} is missing, run scripts/bake-water.py`)
  return response.arrayBuffer()
}
