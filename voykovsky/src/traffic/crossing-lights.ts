/** Seconds of a round: cars go, everybody waits, people go, everybody waits */
const round = 90
const amber = 3
const clearing = 4
/** Crossings with lights that lie closer than this belong to one junction */
const junctionSize = 60

interface LitCrossing { hasSignals: boolean; a: number[]; b: number[] }

/** The lights at crossings. At a junction with crossings over both streets the streets take turns, elsewhere cars and people do */
export class CrossingLights {
  /** For each crossing the second of the round when its cars get green, how long they keep it, and the green of its people; no green at all without lights */
  private readonly starts: Float32Array
  private readonly carGreen: Float32Array
  private readonly peopleStart: Float32Array
  private readonly peopleGreen: Float32Array
  /** Number of the junction */
  readonly junction: Int16Array
  private clock = 0

  constructor(crossings: readonly LitCrossing[]) {
    const count = crossings.length
    this.starts = new Float32Array(count)
    this.carGreen = new Float32Array(count)
    this.peopleStart = new Float32Array(count)
    this.peopleGreen = new Float32Array(count)
    this.junction = new Int16Array(count).fill(-1)
    crossings.forEach(({ hasSignals }, first) => {
      if (!hasSignals || this.junction[first] >= 0) return
      const members = crossings.flatMap((other, index) => (other.hasSignals && distance(crossings[first], other) < junctionSize ? [index] : []))
      const isAcross = members.map((index) => Math.abs(cosineBetween(crossings[first], crossings[index])) < 0.6)
      const takesTurns = isAcross.includes(true)
      members.forEach((index, k) => this.time({ index, junction: first, takesTurns, isAcross: isAcross[k] }))
    })
  }

  update(seconds: number) {
    this.clock += seconds
  }

  /** Seconds of green left for cars over a crossing, 0 while they have to stop */
  greenForCars(crossing: number) {
    const since = this.since(crossing, this.starts[crossing])
    return Math.max(this.carGreen[crossing] - since, 0)
  }

  /** Seconds of green left for people */
  greenForPeople(crossing: number) {
    const since = this.since(crossing, this.peopleStart[crossing])
    return Math.max(this.peopleGreen[crossing] - since, 0)
  }

  /** Two streets: people go over one while cars go along the other */
  private time({ index, junction, takesTurns, isAcross }: { index: number; junction: number; takesTurns: boolean; isAcross: boolean }) {
    this.junction[index] = junction
    if (!takesTurns) {
      this.carGreen[index] = 55
      this.peopleStart[index] = 55 + amber + 1
      this.peopleGreen[index] = round - 55 - amber - 1 - clearing - 6
      return
    }
    const half = round / 2
    this.starts[index] = isAcross ? half : 0
    this.carGreen[index] = half - amber - clearing
    this.peopleStart[index] = isAcross ? 1 : half + 1
    this.peopleGreen[index] = half - clearing - 9
  }

  /** Junctions do not switch at the same moment */
  private since(crossing: number, start: number) {
    const shift = this.junction[crossing] * 17
    return (((this.clock + shift - start) % round) + round) % round
  }
}

function distance(one: LitCrossing, other: LitCrossing) {
  return Math.hypot(one.a[0] + one.b[0] - other.a[0] - other.b[0], one.a[1] + one.b[1] - other.a[1] - other.b[1]) / 2
}

function cosineBetween(one: LitCrossing, other: LitCrossing) {
  const [ax, az, bx, bz] = [one.b[0] - one.a[0], one.b[1] - one.a[1], other.b[0] - other.a[0], other.b[1] - other.a[1]]
  return (ax * bx + az * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz))
}
