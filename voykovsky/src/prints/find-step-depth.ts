import type { Weather } from '../weather/weather'

/** Metres that a sole presses into painted snow, at most, and the loose snow from which it does */
const thin = { most: 0.02, loose: 0.03 }
/** Metres of a print in soft earth, and the mud from which there is any */
const earth = { depth: 0.012, from: 0.15 }

/** Metres that a sole sinks in: what the feet found in drawn snow, a faint print on thin, trodden or frozen snow, and one in mud where there is no snow */
export function findStepDepth({ sunk, weather: { state, stores } }: { sunk: number; weather: Weather }) {
  if (state.snow < 0.002) return state.mud > earth.from ? earth.depth : 0
  const loose = Math.min(Math.max(stores.freshSnow, state.slush * (1 - state.ice) * thin.loose) / thin.loose, 1)
  const painted = Math.min(state.snow * 0.6, thin.most) * (0.35 + 0.65 * loose)
  return Math.max(sunk, painted) * (1 - 0.7 * state.ice * state.slush)
}
