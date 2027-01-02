import type { People } from '../people/people'
import type { StreetTraffic } from '../people/street-traffic'
import type { WalkNetwork } from '../people/walk-network'
import { carBodies } from '../traffic/car-bodies'
import type { CarTraffic } from '../traffic/car-traffic'
import { StreetTrams } from '../trams/moves/street-trams'
import type { TramTraffic } from '../trams/moves/tram-traffic'
import { TramFloors } from './tram-floors'

/** Bodies of trams and cars that find room in the list; eleven trams of up to four are the most at a time */
const mostBodies = 64 + 256
/** Metres that people keep more than usual to a car, and less once it has stood for some seconds, so that they can get past it in a narrow place */
const kept = 0.12
const squeezed = -0.25
const squeezeAfter = 15

/** Makes people, trams and cars see each other: who waits boards, others get off, people keep out of the way and trams brake. For cars that brake see StreetCars.meet() */
export class SharedStreet {
  readonly users: StreetTraffic
  readonly floors = new TramFloors()
  private readonly people: People
  private readonly trams: TramTraffic
  private readonly street: StreetTrams
  /** A tram asks once for each party; when alight() refuses, that party stays in */
  private readonly exits: Parameters<StreetTrams['letOff']>[0]
  private readonly greenLeft: (crossing: number) => number
  private driving: CarTraffic | undefined = undefined
  private jumps: number

  constructor({ people, trams, network }: { people: People; trams: TramTraffic; network: WalkNetwork }) {
    const street = new StreetTrams(trams, network)
    this.people = people
    this.trams = trams
    this.street = street
    this.jumps = trams.jumps
    this.exits = { alight: (stop, door) => people.alight(stop, door) }
    this.greenLeft = (crossing) => this.greenBeforeCars(crossing)
    this.users = {
      vehicles: { count: 0, x: new Float32Array(mostBodies), z: new Float32Array(mostBodies), heading: new Float32Array(mostBodies), halfLength: new Float32Array(mostBodies), halfWidth: new Float32Array(mostBodies), speed: new Float32Array(mostBodies) },
      greenLeft: undefined,
      secondsToVehicle: (crossing) => Math.min(this.driving?.secondsToCar(crossing) ?? Infinity, street.secondsToVehicle(crossing)),
      hasTrams: street.hasTrams,
      findOpenDoor: (stop, x, z, door) => street.findOpenDoor(stop, x, z, door),
    }
    people.setTraffic(this.users)
  }

  /** The driving cars while there are any; their lights then count for people as well */
  set cars(cars: CarTraffic | undefined) {
    this.driving = cars
    this.users.greenLeft = cars && this.greenLeft
  }

  /** Call once per picture after the trams and before the people */
  update() {
    const { people, trams, street, users, users: { vehicles } } = this
    trams.running.lanes.people = people
    if (users.hasTrams !== street.hasTrams) {
      users.hasTrams = street.hasTrams
      people.setTraffic(users)
    }
    vehicles.count = 0
    street.writeVehicles(vehicles)
    if (this.jumps !== trams.jumps) people.clearWay(vehicles)
    this.jumps = trams.jumps
    if (this.driving) this.writeCars(this.driving)
    street.letOff(this.exits)
    street.writeFloors(this.floors)
  }

  /** While nobody is out, trams brake for nobody */
  rest() {
    this.trams.running.lanes.people = undefined
  }

  private writeCars(cars: CarTraffic) {
    const { vehicles } = this.users
    for (let car = 0; car < cars.capacity; car++) {
      if (cars.route[car] < 0 || cars.isOnBridge(car)) continue
      if (vehicles.count === vehicles.x.length) throw new Error('The list of vehicles is too short for the cars')
      const at = vehicles.count++
      const { halfLength, halfWidth } = carBodies[cars.body[car]]
      const room = cars.still[car] > squeezeAfter ? squeezed : kept
      vehicles.x[at] = cars.x[car]
      vehicles.z[at] = cars.z[car]
      vehicles.heading[at] = cars.heading[car] + Math.PI / 2
      vehicles.halfLength[at] = halfLength + room
      vehicles.halfWidth[at] = halfWidth + room
      vehicles.speed[at] = cars.speed[car]
    }
  }

  /** Seconds of green for people, none while a car is still on the crossing */
  private greenBeforeCars(crossing: number) {
    const cars = this.driving
    return !cars || cars.isTaken(crossing) ? 0 : cars.lights.greenForPeople(crossing)
  }
}
