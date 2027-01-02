import { MathUtils, Vector4 } from 'three/webgpu'
import { config } from '../config'
import { createBands, type Band } from './create-bands'

/** Smallest share of the distances of the config that a picture with few pixels leads to */
const least = 0.5
/** Share by which the distances move per second, so that trees change leaf by leaf and not all at once */
const speed = 0.12
/** Change of the share after which the trees have to be sorted again */
const sortStep = 0.004

/** The distances of the detail levels while the page runs. They follow the number of drawn pixels where config.trees.pixels says so, since a level is as coarse as the pixels allow and not as the metres; a measurement can set the share itself and switch the flat cards off. list and vectors stay the same objects, so whoever holds one sees every change */
class TreeBands {
  readonly list: Band[] = createBands()
  /** The same for the graphics chip: from, full, leave, gone */
  readonly vectors = this.list.map(toVector)
  /** Share of the distances that a measurement asks for */
  forced: number | undefined = undefined
  /** False draws the nearest leaves with their fold at any distance */
  isFlat = true
  /** False draws all of the nearest leaves up to the next level, instead of half as many larger cards from config.trees.closeFrom on */
  isClose = true
  private scale = 1
  private sorted = 1
  private hasFlat = true
  private hasClose = true
  /** The distances of the config that the bands were last made from, which a measurement may change */
  private edges = 0
  /** A measurement and the first picture take their distances at once */
  private isSudden = true
  private at = 0

  /** Takes the distances from the config again, which the address may have changed since the page began to load */
  reset() {
    this.scale = 1
    this.sorted = 1
    this.isSudden = true
    this.apply()
  }

  /** pixelsPerRadian is the number of drawn pixels across one radian of the view. True when the trees have to be sorted again */
  follow(pixelsPerRadian: number) {
    const { pixels } = config.trees
    const wanted = this.forced ?? (pixels > 0 ? MathUtils.clamp(pixelsPerRadian / pixels, least, 1) : 1)
    const now = performance.now()
    const most = this.isSudden || this.forced !== undefined ? 1 : ((now - this.at) / 1000) * speed
    this.at = now
    this.isSudden = this.forced !== undefined
    const { near, middle, far, distant, farShares } = config.trees
    // one number, so that no frame makes garbage for it
    const edges = near + middle * farShares[0] * 1e3 + far * farShares[1] * 1e6 + distant * farShares[2] * 1e9
    const isSwitched = this.isFlat !== this.hasFlat || this.isClose !== this.hasClose || edges !== this.edges
    this.edges = edges
    if (wanted === this.scale && !isSwitched) return false
    this.scale += MathUtils.clamp(wanted - this.scale, -most, most)
    this.hasFlat = this.isFlat
    this.hasClose = this.isClose
    this.apply()
    if (!isSwitched && this.scale !== wanted && Math.abs(this.scale - this.sorted) < sortStep) return false
    this.sorted = this.scale
    return true
  }

  private apply() {
    createBands({ scale: this.scale, flatFrom: this.isFlat ? config.trees.flatFrom : 0, closeFrom: this.isClose ? config.trees.closeFrom : 0 }).forEach((band, i) => {
      Object.assign(this.list[i], band)
      this.vectors[i].copy(toVector(band))
    })
  }
}

function toVector({ from, full, leave, gone }: Band) {
  return new Vector4(from, full, leave, gone)
}

export const treeBands = new TreeBands()
