import type { Building } from './area'

/** Sizes in metres; sill is measured from the bottom of a level */
export interface FacadeStyle { wall: 'plaster' | 'tile' | 'panel' | 'brick'; bay: number; floor: number; window: [number, number]; sill: number; plinth: number; balcony: 'balustrade' | 'loggia' | 'none'; cornice: number }

/** Typical proportions per kind of building, judged from photos of the area */
export const facadeStyles: Record<Building['style'], FacadeStyle> = {
  stalinist: { wall: 'tile', bay: 3.1, floor: 3.3, window: [1.4, 1.75], sill: 0.8, plinth: 0.9, balcony: 'balustrade', cornice: 0.75 },
  brick: { wall: 'brick', bay: 3.1, floor: 3, window: [1.5, 1.5], sill: 0.85, plinth: 0.9, balcony: 'loggia', cornice: 0.25 },
  panel: { wall: 'panel', bay: 3.2, floor: 3, window: [1.6, 1.45], sill: 0.85, plinth: 0.9, balcony: 'loggia', cornice: 0.12 },
  public: { wall: 'plaster', bay: 3.4, floor: 3.4, window: [1.9, 1.95], sill: 0.8, plinth: 0.6, balcony: 'none', cornice: 0.35 },
  small: { wall: 'plaster', bay: 4.2, floor: 3.4, window: [1.3, 1.1], sill: 1.2, plinth: 0.2, balcony: 'none', cornice: 0.18 },
}
