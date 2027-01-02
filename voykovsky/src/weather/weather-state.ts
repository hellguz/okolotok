/** Everything about the weather that ground, walls, trees and air follow; each value is also a uniform of the environment. What drives what: recipes/weather-control.md */
export interface WeatherState {
  /** Degrees Celsius */
  temperature: number
  /** Relative, 0-1 */
  humidity: number
  /** Metres per second */
  wind: number
  /** Radians that the wind blows towards: 0 is east, growing to south, so (cos, sin) is its way in x and z */
  windDirection: number
  /** How much the wind comes in bursts, 0-1 */
  gusts: number
  /** Share of the heaviest rain and snowfall, 0-1; both above 0 is sleet */
  rain: number
  snowfall: number
  /** Metres of snow on open level ground */
  snow: number
  /** 0 is fresh powder, 1 is old, settled and dirty */
  snowAge: number
  /** Dirt that the days since the last snowfall have thrown on snow near roads and soil, 0-1.6, and share of all dirt in snow that the slider leaves, 0-1 */
  snowGrime: number
  snowDirt: number
  /** Hard frozen crust on the snow or shining through it, 0-1 */
  crust: number
  /** Share of the lying snow that is soaked, 0-1; in frost it hardens and stays as ruts, which ice tells apart */
  slush: number
  /** Share of standing water and wet ground that is frozen, 0-1 */
  ice: number
  /** Metres to which water is frozen */
  iceThickness: number
  /** Rime on open surfaces, 0-1 */
  frost: number
  /** 0 dry, 1 soaked */
  wetness: number
  /** Share of the hollows that is filled with water, 0-1 */
  puddles: number
  /** Metres of water above full hollows, 0-0.1 */
  flood: number
  /** Fallen leaves on the ground, 0-1 */
  litter: number
  /** 0 fresh and coloured, 1 brown mush */
  litterDecay: number
  /** How much soil is loose and spread into snow, slush, water and tracks, 0-1 */
  mud: number
  /** Poplar fluff and pollen in the air and lying, 0-1 */
  fluff: number
  pollen: number
  /** Light lost per metre in addition to the haze of the settings, squared like that one */
  haze: number
  /** Mist that lies on the ground, 0-1 */
  mist: number
}
