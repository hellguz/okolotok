import { peopleSettings } from './people-settings'
import type { WalkingWeather } from './walking-weather'
import { wayKinds } from './walk-network-file'

const kindCount = 7

/** How the ground of each kind of way slows people down, by the numbers of wayKinds */
export class WalkingGround {
  /** Share of the usual speed, for most people and for elderly ones */
  readonly pace = new Float32Array(kindCount).fill(1)
  readonly elderlyPace = new Float32Array(kindCount).fill(1)
  /** Share of the usual length of a step */
  readonly step = new Float32Array(kindCount).fill(1)
  /** Metres that a shoe sinks into the snow; the feet of the crowd stand this deep in the drawn one */
  readonly depth = new Float32Array(kindCount)
  /** 0 to 1: how slippery it is */
  readonly ice = new Float32Array(kindCount)
  /** Metres that a metre counts as when people choose their way */
  readonly prices = new Float32Array(kindCount).fill(1)

  follow(weather: WalkingWeather) {
    const { rain, ice, snow } = peopleSettings
    const hurry = 1 + (rain.hurry - 1) * Math.min(weather.rain / 0.3, 1)
    for (let kind = 0; kind < kindCount; kind++) {
      const lies = findSnow(kind, weather)
      const depth = findSinking(kind, lies)
      // snow on top takes away the slide, and so do the grit of pavements and the dry floor of passages
      const slide = kind === wayKinds.passage ? 0 : weather.ice * (1 - Math.min(lies / 0.12, 1) * 0.7)
      const heavy = Math.max(1 - Math.max(depth - 0.03, 0) / snow.deep, 0) * (1 - snow.slowest) + snow.slowest
      const steps = kind === wayKinds.steps ? 0.6 : 1
      this.depth[kind] = depth
      this.ice[kind] = slide
      this.pace[kind] = (1 - (1 - ice.pace) * slide) * heavy * steps * (slide > 0.3 ? 1 : hurry)
      this.elderlyPace[kind] = (1 - (1 - ice.elderlyPace) * slide) * heavy * steps
      this.step[kind] = (1 - (1 - ice.step) * slide) * (1 - (1 - snow.step) * Math.min(depth / snow.deep, 1)) * (kind === wayKinds.steps ? 0.75 : 1)
      this.prices[kind] = findDislike(kind) * (1 + Math.max(depth - 0.03, 0) * 4)
    }
  }
}

function findSnow(kind: number, { clearedSnow, troddenSnow, drivenSnow, openSnow }: WalkingWeather) {
  if (kind === wayKinds.passage) return 0
  if (kind === wayKinds.footway || kind === wayKinds.steps) return clearedSnow
  if (kind === wayKinds.path) return troddenSnow
  return kind === wayKinds.link ? openSnow : drivenSnow
}

/** Prepared ways carry, however high their snow lies; only the open snow between them gives way */
function findSinking(kind: number, lies: number) {
  const { share, most } = kind === wayKinds.link ? peopleSettings.sinks.open : peopleSettings.sinks.pressed
  return Math.min(lies * share, most)
}

/** Roads of yards are taken where no pavement is near, streets are crossed no more often than needed */
function findDislike(kind: number) {
  if (kind === wayKinds.drive) return 1.25
  if (kind === wayKinds.crossing) return 1.6
  return kind === wayKinds.link ? 1.2 : 1
}
