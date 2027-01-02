import { Group, MathUtils, type PerspectiveCamera, type WebGPURenderer } from 'three/webgpu'
import { config } from '../config'
import type { Sight } from '../culling/sight'
import { MoverGroup } from '../movers/mover-group'
import type { Movers } from '../movers/movers'
import { People } from '../people/people'
import { peopleSettings } from '../people/people-settings'
import { readWalkingWeather } from '../people/read-walking-weather'
import type { WalkField } from '../people/walk-field'
import { WalkFloor } from '../people/walk-floor'
import type { WalkNetwork } from '../people/walk-network'
import type { Place } from '../player/walker'
import type { TramTraffic } from '../trams/moves/tram-traffic'
import type { Weather } from '../weather/weather'
import type { Area } from '../world/area'
import { Crowd } from './crowd'
import { FootGround, type FootSnow } from './foot-ground'
import type { LoadedWardrobe } from './load-bodies'
import { loadClothes } from './load-clothes'
import { PeopleShade } from './people-shade'
import { SharedStreet } from './shared-street'
import { findWardrobes } from './wardrobes'

/** The app knows no year, but weekdays need one */
const year = 2026

export interface PeopleParts {
  renderer: WebGPURenderer
  area: Area
  weather: Weather
  snow: FootSnow
  movers: Pick<Movers, 'addPeople' | 'needsPeople'>
  trams: TramTraffic
}

/** The people of the area: who walks where, and how they are drawn. Add group to the scene and call update() once per picture after the weather and before the movers */
export class PeopleLayer {
  readonly group = new Group()
  readonly people: People
  readonly crowd: Crowd
  readonly field: WalkField
  /** Give it the driving cars, see SharedStreet.cars */
  readonly street: SharedStreet
  private weather: Weather
  private movers: PeopleParts['movers']
  private inTheWay: MoverGroup
  private shade = new PeopleShade()
  private isOut = true
  /** Seconds until the weather is read again */
  private rest = 0
  private isSettled = false

  constructor({ renderer, area, walks, weather, snow, movers, trams }: PeopleParts & { walks: { network: WalkNetwork; field: WalkField } }) {
    this.weather = weather
    this.movers = movers
    this.field = walks.field
    this.people = new People({ area, ...walks, seed: 1 })
    this.street = new SharedStreet({ people: this.people, trams, network: walks.network })
    this.crowd = new Crowd({ renderer, state: this.people.state, ground: new FootGround({ area, floor: new WalkFloor(area), snow, trams: this.street.floors }) })
    this.group.name = 'people'
    this.group.add(this.shade.mesh)
    this.inTheWay = new MoverGroup({ object: this.group, casters: [] })
  }

  /** Whether the weather asks for clothes that are not here yet */
  get lacksClothes() {
    return this.isOut && findWardrobes(this.weather.state.temperature).some((wardrobe) => !this.crowd.worn.includes(wardrobe))
  }

  /** Loads what lacksClothes speaks of. Show it to unpack(), prepare its materials, add it to the group and call wear() */
  fetchClothes() {
    return loadClothes({ temperature: this.weather.state.temperature, worn: this.crowd.worn })
  }

  /** Makes the meshes of new clothes, which nobody wears before wear() */
  unpack(clothes: LoadedWardrobe[]) {
    const made = new Group()
    for (const loaded of clothes) made.add(...this.crowd.unpack(loaded))
    this.inTheWay.casters.push(...this.crowd.casters.slice(this.inTheWay.casters.length).map((mesh) => ({ mesh })))
    this.movers.addPeople(this.inTheWay)
    return made
  }

  wear(clothes: LoadedWardrobe[]) {
    for (const { wardrobe } of clothes) this.crowd.wear(wardrobe)
  }

  /** Prepares what the graphics chip works out for the bodies, beside the page; wait for it before the first update() */
  compile() {
    return this.crowd.compile()
  }

  /** Whether anybody is out */
  get isOn() {
    return this.isOut
  }

  set isOn(isOn: boolean) {
    if (isOn === this.isOut) return
    this.isOut = isOn
    // coming back they are where they would be by now
    this.isSettled = false
    if (isOn) return
    this.street.rest()
    this.crowd.hide()
    this.shade.hide()
    this.inTheWay.clear()
  }

  /** Number of people against the usual one; more or fewer come and go by themselves through the doors */
  set share(share: number) {
    peopleSettings.share = share
  }

  update({ seconds, camera, sight, place }: { seconds: number; camera: PerspectiveCamera; sight: Sight; place: Place }) {
    if (!this.isOut) return
    const { people, crowd, weather } = this
    this.see({ camera, place })
    this.rest -= seconds
    if (this.rest <= 0 || !this.isSettled) this.followWeather()
    // first, as nobody may appear on a car or a tram
    this.street.update()
    if (!this.isSettled) people.settle()
    this.isSettled = true
    people.update(seconds)
    crowd.castersWanted = this.movers.needsPeople ? config.movers.mostPeople : 0
    crowd.update({ seconds, eye: camera.position, sight, temperature: weather.state.temperature, rain: weather.state.rain })
    this.shade.update({ picker: crowd.picker, state: people.state, feet: crowd.feet })
    this.standInTheWay()
  }

  /** Tells the shadows and headlamps who casts, the same people as in the lists of the casters */
  private standInTheWay() {
    const { inTheWay, crowd: { picker, feet }, people: { state } } = this
    inTheWay.clear()
    for (let i = 0; i < picker.count; i++) {
      const person = picker.chosen[i]
      if (picker.casts[person] === 0) continue
      inTheWay.add({ x: state.x[person], y: Math.min(feet.spotY[person * 2], feet.spotY[person * 2 + 1]), z: state.z[person], height: state.height[person] })
    }
  }

  /** Tells the people where the visitor is, whom they walk around */
  private see({ camera, place: { look, isFlying } }: { camera: PerspectiveCamera; place: Place }) {
    const { viewer } = this.people
    viewer.x = camera.position.x
    viewer.y = camera.position.y - config.player.eyeHeight
    viewer.z = camera.position.z
    viewer.heading = -look[1]
    viewer.halfAngle = Math.atan(Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.aspect)
    viewer.isWalking = !isFlying
  }

  private followWeather() {
    this.rest = 1
    readWalkingWeather({ weather: this.weather, year, into: this.people.weather })
    this.people.followWeather()
  }
}
