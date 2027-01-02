import { loadWalkData } from '../people/load-walk-data'
import { siteFiles } from '../storage/site-files'
import { loadClothes } from './load-clothes'
import { PeopleLayer, type PeopleParts } from './people-layer'

/** Fetches ways, bodies and the clothes for this weather and makes the people of the area. Import it only once the page can be used, because all that belongs to people comes with it */
export async function startPeople(parts: PeopleParts) {
  const [walks, clothes] = await Promise.all([loadWalks(), loadClothes({ temperature: parts.weather.state.temperature, worn: [] })])
  const layer = new PeopleLayer({ ...parts, walks })
  layer.group.add(layer.unpack(clothes))
  layer.wear(clothes)
  return layer
}

async function loadWalks() {
  const [network, field] = await Promise.all(['data/walk-network.json', 'data/walk-field.png'].map((path) => siteFiles.loadAddress(path)))
  return loadWalkData({ network, field })
}
