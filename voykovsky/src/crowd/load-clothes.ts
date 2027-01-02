import { loadBodies } from './load-bodies'
import { findWardrobes, type Wardrobe } from './wardrobes'

/** Loads the wardrobes that people need at this temperature and do not wear yet */
export function loadClothes({ temperature, worn }: { temperature: number; worn: Wardrobe[] }) {
  return Promise.all(findWardrobes(temperature).filter((wardrobe) => !worn.includes(wardrobe)).map(loadBodies))
}
