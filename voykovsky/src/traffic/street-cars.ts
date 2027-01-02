import { Vector3, type PerspectiveCamera, type TextureNode } from 'three/webgpu'
import type { Sight } from '../culling/sight'
import type { Environment } from '../environment/environment'
import type { createVehicleMaps } from '../materials/create-vehicle-maps'
import type { Movers } from '../movers/movers'
import type { People } from '../people/people'
import type { WalkNetwork } from '../people/walk-network'
import type { Place } from '../player/walker'
import type { TramTraffic } from '../trams/moves/tram-traffic'
import type { Weather } from '../weather/weather'
import type { Area } from '../world/area'
import { CarMovers } from './car-movers'
import { CarPoses } from './car-poses'
import { CarSpray } from './car-spray'
import { CarTraffic } from './car-traffic'
import { MovingCars } from './moving-cars'
import { PeopleNearLanes } from './people-near-lanes'
import { readDrivingWeather, type RoadWeather } from './read-driving-weather'
import { readRoadWeather } from './read-road-weather'
import type { Steps } from '../weather/steps'
import type { StreetUsers } from './street-users'
import { TrafficFloor } from './traffic-floor'
import type { TrafficNet } from './traffic-net'

/** The app knows no year, but weekdays need one */
const year = 2026
/** Hours that the clock may jump before the streets are filled anew */
const farJump = 0.75
/** Where the visitor counts as while flying */
const away = 1e6
/** What people ask for while nobody is out */
const nobody = new Uint8Array(256)
/** Metres from the eye up to which cars come and go only behind houses, within which looking away is not enough, and within which nothing hides them */
const watched = { far: 250, near: 40, closest: 15 }
const carSize = { radius: 2.9, height: 2.9 }

interface Made { data: { net: TrafficNet; network: WalkNetwork }; floor: TrafficFloor; group: MovingCars }

export interface StreetCarsParts {
  area: Area
  /** Paint and lamps of the bodies, from the parked cars */
  maps: Map<number, ReturnType<typeof createVehicleMaps>>
  trams: TramTraffic
  movers: Movers
  environment: Environment
  weather: Weather
  camera: PerspectiveCamera
  depth: TextureNode
  /** Share of the usual number of cars */
  density: number
}

/** The driving cars of the area: their traffic, their look, their shadows and light and what their wheels throw up. Made by inSteps(). Add group to the scene and spray to the overlay, and call update() once per picture after trams and people. What people see of them goes through SharedStreet */
export class StreetCars {
  readonly group: MovingCars
  readonly traffic: CarTraffic
  /** Off for pictures of scripts: the cars of the hour stand still */
  isRunning = true
  private readonly sprayed: CarSpray
  private readonly poses: CarPoses
  private readonly lent: CarMovers
  private readonly weather: Weather
  private readonly trams: TramTraffic
  private readonly others: StreetUsers
  private readonly road: RoadWeather = { wetness: 0, slush: 0, snow: 0, ice: 0, fog: 0 }
  private nearLanes: PeopleNearLanes | undefined
  /** Seconds until the weather is read again */
  private rest = 0
  private settledHour = NaN
  private share: number
  private isOut = true
  /** Jumps of the trams that cars have made way for */
  private jumps: number
  private sight: Sight | undefined = undefined
  private readonly eye = new Vector3()
  private readonly box = { west: 0, east: 0, bottom: 0, top: 0, north: 0, south: 0 }
  private readonly cylinder = { x: 0, z: 0, radius: carSize.radius, top: 0 }
  private readonly watch = (x: number, y: number, z: number) => this.isWatched(x, y, z)

  private constructor({ data: { net, network }, floor, group, trams, movers, environment, weather, camera, depth, density }: StreetCarsParts & Made) {
    this.weather = weather
    this.trams = trams
    this.jumps = trams.jumps
    this.share = density
    this.others = {
      walking: nobody,
      waiting: nobody,
      findRoomAhead: (lane) => this.nearLanes?.findRoomAhead(lane) ?? Infinity,
      viewer: { x: away, y: 0, z: away },
      readTrams: (request) => trams.readAt(request),
    }
    this.traffic = new CarTraffic({ net, floor, crossings: network.crossings, users: this.others })
    this.group = group
    this.poses = new CarPoses({ cars: this.traffic, net, floor, environment })
    this.lent = new CarMovers({ movers, outlines: this.group.outlines, capacity: this.traffic.capacity })
    this.sprayed = new CarSpray({ environment, camera, depth })
  }

  /** Measures the floor of the lanes and makes the meshes in small pieces, and then the cars themselves */
  static *inSteps(parts: StreetCarsParts & { data: Made['data'] }): Steps<StreetCars> {
    const { area, data: { net }, maps, environment } = parts
    const floor = new TrafficFloor({ net, area, isMeasured: false })
    yield* floor.measureAll({ net, area })
    const group = new MovingCars()
    yield* group.fill({ maps, environment })
    yield
    return new StreetCars({ ...parts, floor, group })
  }

  /** Whether any cars drive */
  get isOn() {
    return this.isOut
  }

  set isOn(isOn: boolean) {
    if (isOn === this.isOut) return
    this.isOut = isOn
    this.settledHour = NaN
    if (isOn) return
    this.traffic.clear()
    this.group.hide()
    this.lent.clear()
    this.sprayed.mesh.visible = false
  }

  /** Share of the usual number of cars; where nobody looks they are changed at once */
  get density() {
    return this.share
  }

  set density(density: number) {
    if (density === this.share) return
    this.share = density
    this.settledHour = NaN
  }

  /** Numbers of CarPoses: where each car stands and how it looks */
  get numbers() {
    return this.poses.numbers
  }

  get spray() {
    return this.sprayed.mesh
  }

  /** From now on cars brake for these people, or for nobody but the visitor */
  meet(people: Pick<People, 'state' | 'crossings'> | undefined) {
    this.nearLanes = people && new PeopleNearLanes(people.state)
    this.others.walking = people?.crossings.walking ?? nobody
    this.others.waiting = people?.crossings.waiting ?? nobody
  }

  /** After the picture was put together anew */
  readDepth(depth: TextureNode) {
    this.sprayed.readDepth(depth)
  }

  update({ seconds, camera, sight, place: { isFlying } }: { seconds: number; camera: PerspectiveCamera; sight: Sight; place: Place }) {
    if (!this.isOut) return
    const { traffic, poses, others: { viewer }, group, trams } = this
    this.sight = sight
    this.eye.copy(camera.position)
    const eye = camera.position
    viewer.x = isFlying ? away : eye.x
    viewer.y = eye.y
    viewer.z = isFlying ? away : eye.z
    this.nearLanes?.update()
    this.rest -= seconds
    if (this.rest <= 0 || Number.isNaN(this.settledHour)) this.followWeather()
    if (this.jumps !== trams.jumps) traffic.clearWay()
    this.jumps = trams.jumps
    if (this.isRunning) traffic.update(seconds)
    poses.update({ seconds, roofSnow: this.weather.state.snow })
    group.update({ cars: traffic, numbers: poses.numbers, sight })
    this.lent.update({ cars: traffic, numbers: poses.numbers, eye })
    this.sprayed.update({ cars: traffic, numbers: poses.numbers, eye })
  }

  private followWeather() {
    const { traffic, weather, weather: { date } } = this
    this.rest = 1
    readRoadWeather({ weather, into: this.road })
    readDrivingWeather({ road: this.road, into: traffic.weather })
    traffic.followWeather()
    const weekday = new Date(Date.UTC(year, date.month - 1, date.day)).getUTCDay()
    traffic.isWeekend = weekday === 0 || weekday === 6
    traffic.hour = date.hour
    traffic.density = this.share
    const jump = Math.abs(date.hour - this.settledHour)
    if (Math.min(jump, 24 - jump) < farJump) {
      // time that passes by itself needs no new cars
      this.settledHour = date.hour
      return
    }
    this.settledHour = date.hour
    if (this.isRunning) traffic.refill(this.watch)
    else traffic.settle()
  }

  /** Whether a car that comes or goes at this place could be noticed */
  private isWatched(x: number, y: number, z: number) {
    const { eye, sight, box, cylinder } = this
    const distance = Math.hypot(x - eye.x, y - eye.y, z - eye.z)
    if (distance < watched.closest) return true
    if (distance > watched.far || !sight) return false
    box.west = x - carSize.radius
    box.east = x + carSize.radius
    box.north = z - carSize.radius
    box.south = z + carSize.radius
    box.bottom = y
    box.top = y + carSize.height
    if (distance > watched.near && !sight.framesCell(box)) return false
    cylinder.x = x
    cylinder.z = z
    cylinder.top = box.top
    return !sight.hidesCylinder(cylinder)
  }
}
