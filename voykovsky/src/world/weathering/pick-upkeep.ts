import { scatter } from '../scatter'

/** How much of the usual dirt a house has: about one in three was cleaned or painted lately */
export function pickUpkeep(building: number) {
  const chance = scatter(building % 9973, 3)
  return chance < 0.32 ? 0.2 : 0.35 + chance * 0.85
}
