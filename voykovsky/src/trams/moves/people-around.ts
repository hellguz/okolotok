/** Copy of what people/street-traffic.ts asks and offers, so that trams also run without people */
export interface VehicleList { count: number; x: Float32Array; z: Float32Array; heading: Float32Array; halfLength: Float32Array; halfWidth: Float32Array; speed: Float32Array }
export interface TramDoor { x: number; z: number; insideX: number; insideZ: number }
/** Takes the floors of standing trams: middle of a body at the height of the rails, yaw as rotation.y of three, half its length, and treads as in TramType */
export interface StandingFloors {
  clear: () => void
  add: (floor: { x: number; y: number; z: number; yaw: number; half: number; treads: readonly { to: number; height: number }[] }) => void
}
export interface Lane { x: number; z: number; heading: number; halfWidth: number; reach: number }

/** The part of People that trams use */
export interface PeopleAround {
  findRoomAhead: (lane: Lane) => number
  alight: (stop: number, door: TramDoor) => boolean
}
/** Somebody on foot who is not one of the people: the visitor */
export interface Walker { x: number; z: number; isWalking: boolean }
/** The parts of walk-network.json that trams use */
export interface CrossingsAndStops {
  ends: { kind: string; at?: readonly number[] }[]
  crossings: { a: readonly number[]; b: readonly number[]; hasSignals: boolean }[]
}
