/** What scripts/bake-plate.py writes: lengths in tenths of a metre, from the middle of the area */
export interface TownData {
  radius: number
  halfX: number
  halfZ: number
  terrain: { step: number; columns: number; rows: number; heights: number[] }
  houses: HouseData[]
  /** Kind, x, z, height and radius of the crown */
  trees: [string, number, number, number, number][]
  lamps: [number, number][]
  /** x, z, angle in radians and number of the paint */
  cars: [number, number, number, number][]
  counts: TownCounts
}

export interface HouseData { ring: [number, number][]; low: number; base: number; tall: number; levels: number; wall: string; roofColour: string; roof: number[] }

/** How many there are in the whole area, more than stand on the plate */
export interface TownCounts { houses: number; lamps: number; cars: number; trees: number; tramTracks: number }
