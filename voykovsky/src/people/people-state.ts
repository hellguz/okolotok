/** Everyone who is outside, as lists of numbers: what drawing reads after every update. A person keeps the slot for the whole trip */
export class PeopleState {
  readonly capacity: number
  /** 1 while somebody is to be drawn */
  readonly active: Uint8Array
  /** Grows by one whenever a slot gets a new person, so that drawing knows when to pick other clothes */
  readonly turn: Uint16Array
  /** Any number from 0 to 65535 that stays with a person: body, clothes, colours */
  readonly look: Uint16Array
  /** See ages in party-kinds.ts */
  readonly age: Uint8Array
  /** Metres from sole to crown; for a dog the height of its back */
  readonly height: Float32Array
  readonly x: Float32Array
  /** Ground, bridge or stairs under the feet, without the snow that lies on it */
  readonly y: Float32Array
  readonly z: Float32Array
  /** Radians clockwise from north: the way ahead is (sin, -cos) in x and z, rotation.y of a model that looks to -z is the negative */
  readonly heading: Float32Array
  /** Metres per second over the ground, 0 while standing */
  readonly speed: Float32Array
  /** 0 to 1 over two steps; it grows with the way, not with time, so feet do not slide. The left heel lands at 0, the right one at 0.5 */
  readonly phase: Float32Array
  /** Metres of two steps */
  readonly stride: Float32Array
  /** Metres that feet sink into snow */
  readonly wade: Float32Array
  /** 0 to 1: careful flat steps on ice */
  readonly care: Float32Array
  /** 0 to 1 through a slip that is caught with a quick step, 0 while there is none */
  readonly slip: Float32Array
  /** 1 behind a door, 0 outside; somebody in a doorway is between */
  readonly doorway: Float32Array
  /** 0 standing, 1 seated on the bench */
  readonly seat: Float32Array
  /** See covers */
  readonly cover: Uint8Array
  /** 0 to 1: how far the umbrella is open or the hood is up */
  readonly coverOpen: Float32Array
  /** See loads */
  readonly load: Uint8Array
  /** Everyone of a group has the same number, and place counts its members; the first one leads. Children walk beside place 0 */
  readonly party: Int16Array
  readonly place: Uint8Array
  /** Height of the way: 0 on the ground, 1 on bridges and stairs */
  readonly level: Uint8Array
  /** Metres per second in x and z */
  readonly vx: Float32Array
  readonly vz: Float32Array
  /** For the simulation only: metres per second on dry ground, 0 to 1 for what somebody likes, the cover that they are changing to, and the heading of those who stand (NaN if they keep it) */
  readonly pace: Float32Array
  readonly taste: Float32Array
  readonly nextCover: Uint8Array
  readonly facing: Float32Array

  constructor(capacity: number) {
    this.capacity = capacity
    this.active = new Uint8Array(capacity)
    this.turn = new Uint16Array(capacity)
    this.look = new Uint16Array(capacity)
    this.age = new Uint8Array(capacity)
    this.height = new Float32Array(capacity)
    this.x = new Float32Array(capacity)
    this.y = new Float32Array(capacity)
    this.z = new Float32Array(capacity)
    this.heading = new Float32Array(capacity)
    this.speed = new Float32Array(capacity)
    this.phase = new Float32Array(capacity)
    this.stride = new Float32Array(capacity).fill(1)
    this.wade = new Float32Array(capacity)
    this.care = new Float32Array(capacity)
    this.slip = new Float32Array(capacity)
    this.doorway = new Float32Array(capacity)
    this.seat = new Float32Array(capacity)
    this.cover = new Uint8Array(capacity)
    this.coverOpen = new Float32Array(capacity)
    this.load = new Uint8Array(capacity)
    this.party = new Int16Array(capacity).fill(-1)
    this.place = new Uint8Array(capacity)
    this.level = new Uint8Array(capacity)
    this.vx = new Float32Array(capacity)
    this.vz = new Float32Array(capacity)
    this.pace = new Float32Array(capacity).fill(1)
    this.taste = new Float32Array(capacity)
    this.nextCover = new Uint8Array(capacity)
    this.facing = new Float32Array(capacity).fill(NaN)
  }
}

/** Numbers of what is over the head */
export const covers = { none: 0, hood: 1, umbrella: 2 }

/** Numbers of what somebody has in hand; the pram is 0.85 m ahead, the lead goes to the dog of the same party */
export const loads = { none: 0, bag: 1, backpack: 2, stick: 3, pram: 4, lead: 5, phone: 6 }
