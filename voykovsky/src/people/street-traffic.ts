/** Cars and trams as people see them, one list for all; the module that moves them fills it before people.update() */
export interface VehicleList {
  count: number
  /** Middle of the body, metres */
  x: Float32Array
  z: Float32Array
  /** Radians clockwise from north, as for people */
  heading: Float32Array
  halfLength: Float32Array
  halfWidth: Float32Array
  /** Metres per second forwards */
  speed: Float32Array
}

/** An open door of a tram: the place before it and one inside */
export interface TramDoor { x: number; z: number; insideX: number; insideZ: number }

/** What people ask of cars, trams and lights. Crossings go by their number in walk-network.json, stops by the number of their end in it. Nothing here may make garbage, as it is asked many times per second */
export interface StreetTraffic {
  vehicles: VehicleList
  /** Seconds for which people still have green, 0 while they have red; without it the lights go round by themselves */
  greenLeft?: (crossing: number) => number
  /** Seconds until something that does not stop gets to a crossing without lights; Infinity where all is free or waits for people */
  secondsToVehicle: (crossing: number) => number
  /** Whether trams stop here at all; without them nobody goes to the stops */
  hasTrams: boolean
  /** Writes the nearest door that stays open for some seconds more; false while there is none */
  findOpenDoor: (stop: number, x: number, z: number, door: TramDoor) => boolean
}

/** What a vehicle asks people.findRoomAhead(): its middle in front, the way it goes and how wide and far it sweeps */
export interface Lane { x: number; z: number; heading: number; halfWidth: number; reach: number }
