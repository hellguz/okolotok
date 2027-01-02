import { workInTurns } from '../work-in-turns'
import { loadTrafficData } from './load-traffic-data'
import { StreetCars, type StreetCarsParts } from './street-cars'

/** Fetches the lanes and makes the driving cars of the area, a little between every two pictures, as the page runs already. Import it only once the page can be used, because all that belongs to them comes with it */
export async function startTraffic(parts: StreetCarsParts) {
  return workInTurns(StreetCars.inSteps({ ...parts, data: await loadTrafficData() }))
}
