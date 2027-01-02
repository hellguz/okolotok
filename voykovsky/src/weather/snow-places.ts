/** How snow fares on one kind of place; unsourced numbers are guesses, tuned to the photos of the recipe */
export interface SnowPlace {
  /** Share of the falling snow that comes to lie there */
  catches: number
  /** What wind above 5 m/s takes away (below 0) or brings, next to open ground */
  drift: number
  /** How much faster than open ground it melts */
  warmth: number
  /** Metres of dry and of wet snow that hold before they slide or tip over the edge, what stays, and the share of its limit to which dry snow crumbles; 0 where it goes as a slab */
  holds: { dry: number; wet: number; left: number; crumbles: number }
  /** Feet and wheels press snow to this density at once, kg/m³; 0 is untouched */
  pressed: number
  /** People clear it: from this depth on while it snows, otherwise within some hours, down to a rest */
  cleared: { from: number; hours: number; left: number } | undefined
}

const lasting = { dry: Infinity, wet: Infinity, left: 0, crumbles: 0 }
const open: SnowPlace = { catches: 1, drift: 0, warmth: 1, holds: lasting, pressed: 0, cleared: undefined }

/** The kinds of place with a store of their own; the bank beside a road is fed by what is cleared from it, see run-spells.ts */
export const snowPlaces = {
  openGround: open,
  drivenRoad: { ...open, warmth: 1.4, pressed: 420, cleared: { from: 0.03, hours: 3, left: 0.004 } },
  troddenPath: { ...open, pressed: 400 },
  clearedPath: { ...open, pressed: 380, cleared: { from: 0.05, hours: 4, left: 0.012 } },
  flatRoof: { ...open, drift: -0.5, warmth: 1.15 },
  pitchedRoof: { ...open, catches: 0.9, drift: -0.8, warmth: 1.25, holds: { dry: 0.3, wet: 0.08, left: 0.03, crumbles: 0.7 } },
  carRoof: { ...open, drift: -0.5, holds: { dry: 1.3, wet: 0.35, left: 0.2, crumbles: 0 } },
  carGlass: { ...open, catches: 0.75, drift: -0.7, warmth: 1.2, holds: { dry: 0.95, wet: 0.08, left: 0, crumbles: 0 } },
  carBonnet: { ...open, catches: 0.95, drift: -0.6, warmth: 1.1, holds: { dry: 0.75, wet: 0.13, left: 0.015, crumbles: 0 } },
  ledge: { ...open, catches: 0.7, drift: -0.8, holds: { dry: 0.3, wet: 0.14, left: 0.09, crumbles: 0.88 } },
  // dumps nothing here: it is all that fell and did not melt, see step-branches.ts
  branch: { ...open, catches: 0.5, drift: -0.5, warmth: 1.4 },
  bench: { ...open, catches: 0.95, drift: -0.5, holds: { dry: 0.36, wet: 0.3, left: 0.25, crumbles: 0.9 } },
  fenceTop: { ...open, catches: 0.42, drift: -1.5, warmth: 1.2, holds: { dry: 0.15, wet: 0.06, left: 0.04, crumbles: 0.88 } },
} satisfies Record<string, SnowPlace>

export type SnowPlaceName = keyof typeof snowPlaces
