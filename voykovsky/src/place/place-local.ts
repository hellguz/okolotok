import type { BusySpot, StandingSpot } from '../people/standing-spot'

/** What tells the streets of one country or town from those of another. place.json says it under "local"; whatever it leaves out is as in Moscow */
export interface PlaceLocal {
  /** Four codes, one for each number plate of a body: regions in Russia, districts in Germany, the three letters in Finland */
  plates: { style: 'russian' | 'german' | 'finnish'; codes: [string, string, string, string] }
  cars: {
    /** Bodies of parkedVehicles that stand for another one, by its name, with their shares, which add up to one. Data made by the bakes stays as it is */
    standIns: Record<string, Record<string, number>>
    /** Share of each entry of paints among driving cars */
    colours: number[]
    taxis: { colour: string; share: number; bodies: string[] }
  }
  /** Which texts posters, bills and signs at shops carry */
  words: 'moscow' | 'town' | 'german' | 'finnish'
  /** The two speeds that round signs name, km/h */
  speeds: [number, number]
  /** Plates with street and number on long houses, small enamel numbers beside the door, or lit white boxes with the number */
  houseNumbers: 'russian' | 'german' | 'finnish'
  /** Days by which buds, grown leaves, turning and falling come later than in Moscow */
  leafShift: [number, number, number, number]
  /** People in the streets against Moscow, one for as many */
  people: number
  /** Where people stand about, wait or sit; they come on top of those who walk */
  standing: StandingSpot[]
  /** Where more people walk than elsewhere */
  busy: BusySpot[]
}
