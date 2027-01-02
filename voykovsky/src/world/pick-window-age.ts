import type { Building } from './area'
import type { WindowAge } from './plan-window'
import { scatter } from './scatter'

/** Shares of brown plastic and old wood, estimated from photos; every house differs a little */
const shares: Record<Building['style'], [number, number]> = {
  stalinist: [0.12, 0.22],
  brick: [0.08, 0.2],
  panel: [0.05, 0.14],
  public: [0, 0.04],
  small: [0, 0],
}

/** New and old frames stand side by side, because every household replaces its own; dark is the share of brown frames where photos show it */
export function pickWindowAge({ building, dark, seed }: { building: Building; dark: number | undefined; seed: number }): WindowAge {
  if (building.look?.windows === 'dark') return building.style === 'public' ? 'steel' : 'brown'
  const [brown, wood] = shares[building.style]
  const habit = 0.5 + scatter(building.id % 9973, 1)
  const value = scatter(seed, 9)
  if (dark !== undefined) return value < dark ? 'brown' : value > 1 - (1 - dark) * 0.3 ? 'wood' : 'white'
  if (value < wood * habit) return 'wood'
  return value > 1 - brown * habit ? 'brown' : 'white'
}
