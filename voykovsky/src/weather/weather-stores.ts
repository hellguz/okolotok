import type { SnowPlaceName } from './snow-places'

/** What the weather of the past left behind */
export interface WeatherStores {
  /** Metres of snow by kind of place */
  depths: Record<SnowPlaceName, number>
  /** Metres that slid off a place and lie below it, if they lay on the same area */
  slid: Record<SnowPlaceName, number>
  /** Load from which branches dump their snow, see find-branch-load.ts */
  branchLimit: number
  /** Height in metres of the bank that ploughs leave beside a road */
  bank: number
  /** Look of the snow on open ground, 0-1: soaked or refrozen, old, hard crust on top or shining through, and metres of loose snow above that crust */
  slush: number
  snowAge: number
  crust: number
  freshSnow: number
  /** kg/m³ */
  density: number
  wetness: number
  puddles: number
  /** Metres of water above full hollows */
  flood: number
  /** Share of frozen water, and metres to which it is frozen */
  ice: number
  iceThickness: number
  mud: number
  /** How full of water the soil is, 0-1 */
  soil: number
  /** Days of rain or thaw, which rot leaves */
  wetDays: number
  /** Days since it last snowed, for what people have cleared */
  calmDays: number
  /** How dirty snow has become where dirt gets to, 0-1, see step-grime.ts */
  grime: number
  /** How far traffic, ploughs and salt have worn the lanes bare since the last snowfall, 0-1, see step-road-clear.ts */
  avenueClear: number
  streetClear: number
}
