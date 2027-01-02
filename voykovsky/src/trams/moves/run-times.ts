/** From one stop to the next: metres of the middle of the tram at its ends, and its places every so many seconds from its start */
export interface Leg { from: number; to: number; duration: number; places: Float32Array }

/** Seconds between the kept places */
export const pace = 0.25
/** When a tram of some length is where on a way, on dry or slippery rails: one leg to every stop and one out of the area. All places are those of its middle */
export class RunTimes {
  constructor(readonly legs: Leg[]) {}

  /** Metres of the middle, some seconds after the start of a leg */
  placeAt({ leg, seconds }: { leg: number; seconds: number }) {
    const { places } = this.legs[leg]
    const at = Math.min(Math.max(seconds / pace, 0), places.length - 1.001)
    const i = Math.floor(at)
    const t = at - i
    const [a, b] = [places[i], places[i + 1]]
    const [start, end] = [(b - places[Math.max(i - 1, 0)]) / 2, (places[Math.min(i + 2, places.length - 1)] - a) / 2]
    const s = 1 - t
    return a * s * s * (1 + 2 * t) + b * t * t * (1 + 2 * s) + start * s * s * t - end * t * t * s
  }

  speedAt({ leg, seconds }: { leg: number; seconds: number }) {
    const { places, duration } = this.legs[leg]
    if (seconds < 0 || seconds >= duration) return 0
    // the speed is known in the middle between two places
    const at = Math.min(Math.max(seconds / pace - 0.5, 0), places.length - 2.001)
    const i = Math.floor(at)
    const [before, after] = [places[i + 1] - places[i], places[Math.min(i + 2, places.length - 1)] - places[i + 1]]
    return (before + (after - before) * (at - i)) / pace
  }

  /** Seconds from the start of a leg until the middle reaches a place */
  timeAt({ leg, metres }: { leg: number; metres: number }) {
    const { places, duration } = this.legs[leg]
    let [low, high] = [0, places.length - 1]
    if (metres <= places[low]) return 0
    if (metres >= places[high]) return duration
    while (high - low > 1) {
      const middle = (low + high) >> 1
      if (places[middle] < metres) low = middle
      else high = middle
    }
    return (low + (metres - places[low]) / Math.max(places[high] - places[low], 1e-6)) * pace
  }
}
