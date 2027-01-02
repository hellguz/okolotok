import { cutArea } from '../preview/cut-area'
import type { Circle } from '../preview/is-near'
import type { SignData } from '../signs/sign-data'
import { addDrains, type DrainData } from '../world/add-drains'
import type { Area } from '../world/area'
import { buildGround } from '../world/build-ground'
import { buildHouses } from '../world/build-houses'
import { buildStreetParts } from '../world/build-street-parts'
import { takeSettings, type Settings } from './take-settings'

/** Files of the place that the builders read, by their names in the folder data */
export interface ShapeData { area: Area; signs: SignData; drains: DrainData }

/** settings is the config of the page, circles the places of a preview */
export interface ShapeOrder { settings: Settings; circles: Circle[] | undefined }

/** The files that each task needs */
export const shapeFiles = { houses: ['area', 'signs'], ground: ['area'], streetParts: ['area', 'drains'] } satisfies Record<string, (keyof ShapeData)[]>

/** Shapes that are built beside the page and handed to it without a copy */
export const shapeTasks = {
  houses: ({ settings, circles, area, signs: { walls, fronts, mansards } }: ShapeOrder & Pick<ShapeData, 'area' | 'signs'>) => {
    takeSettings(settings)
    return buildHouses({ area: cutArea({ area, circles }), signs: walls, fronts, mansards })
  },
  ground: ({ settings, circles, area }: ShapeOrder & Pick<ShapeData, 'area'>) => {
    takeSettings(settings)
    return buildGround({ area: cutArea({ area, circles }) })
  },
  /** The drains are not in the area yet, see addDrains; the area of the caller stays as it is */
  streetParts: ({ settings, circles, area, drains }: ShapeOrder & Pick<ShapeData, 'area' | 'drains'>) => {
    takeSettings(settings)
    const own = { ...area, street: { ...area.street, details: [...area.street.details] } }
    addDrains({ area: own, drains })
    return buildStreetParts({ area: cutArea({ area: own, circles }) })
  },
}

export type ShapeTasks = typeof shapeTasks
