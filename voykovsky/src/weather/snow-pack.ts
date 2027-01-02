/** One layer of lying snow */
export interface SnowLayer {
  /** Millimetres of water in all of it, and those of them that are liquid */
  water: number
  liquid: number
  /** kg/m³ */
  density: number
  /** 0 loose, 1 frozen through after it was wet */
  crust: number
  /** 0 fresh, 1 old and dirty */
  old: number
}

/** Lying snow of one place, from the ground up, and the millimetres that slid off it and lie below */
export interface SnowPack { layers: SnowLayer[]; slid: number }
