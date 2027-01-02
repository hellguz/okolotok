/** Metres between the kept samples of a way */
export const wayStep = 0.25
/** A place on the tops of the rails: the middle between them, height, lean to the right in radians, height of the contact wire; and height and lean evened out over some metres, as the springs of a tram do it */
export interface RailPlace { x: number; y: number; z: number; lean: number; wire: number; softY: number; softLean: number }
/** Samples of a way as plain lists, so that they can come from a worker */
export interface Way { xs: Float32Array; ys: Float32Array; zs: Float32Array; leans: Float32Array; wires: Float32Array; softYs: Float32Array; softLeans: Float32Array }

/** The way of a tram through the area, by metres from its start */
export class TrackPath {
  readonly length: number
  readonly count: number
  readonly step = wayStep

  constructor(private readonly way: Way) {
    this.count = way.xs.length
    this.length = (this.count - 1) * wayStep
  }

  place(metres: number, out: RailPlace) {
    const at = Math.min(Math.max(metres / wayStep, 0), this.count - 1.001)
    const i = Math.floor(at)
    const t = at - i
    const { xs, ys, zs, leans, wires, softYs, softLeans } = this.way
    out.x = xs[i] + (xs[i + 1] - xs[i]) * t
    out.y = ys[i] + (ys[i + 1] - ys[i]) * t
    out.z = zs[i] + (zs[i + 1] - zs[i]) * t
    out.lean = leans[i] + (leans[i + 1] - leans[i]) * t
    out.wire = wires[i] + (wires[i + 1] - wires[i]) * t
    out.softY = softYs[i] + (softYs[i + 1] - softYs[i]) * t
    out.softLean = softLeans[i] + (softLeans[i + 1] - softLeans[i]) * t
  }

  /** Metres from the start to the place nearest to a point, not before the given metres */
  find({ x, z, after = 0 }: { x: number; z: number; after?: number }) {
    let best = -1
    let least = 2
    for (let i = Math.ceil(after / wayStep); i < this.count; i++) {
      const away = Math.hypot(this.way.xs[i] - x, this.way.zs[i] - z)
      if (away < least) [least, best] = [away, i]
      // the same place may be passed twice, and the first time counts
      else if (best >= 0 && away > 6) break
    }
    if (best < 0) throw new Error(`The way does not pass ${x} ${z}`)
    return best * wayStep
  }

  /** Direction of travel in radians from east to south, over the metres before and after a place */
  heading({ metres, reach }: { metres: number; reach: number }) {
    const [from, to] = [this.indexAt(metres - reach), this.indexAt(metres + reach)]
    return Math.atan2(this.way.zs[to] - this.way.zs[from], this.way.xs[to] - this.way.xs[from])
  }

  private indexAt(metres: number) {
    return Math.min(Math.max(Math.round(metres / wayStep), 0), this.count - 1)
  }
}
