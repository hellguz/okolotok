import { MathUtils } from 'three/webgpu'
import type { Environment } from '../environment/environment'
import { parkedVehicles } from '../geometry/parked-vehicles'
import { carBodies } from './car-bodies'
import { carNumbers, carStride } from './car-numbers'
import type { CarTraffic } from './car-traffic'
import { paintCar } from './paint-car'
import type { TrafficFloor } from './traffic-floor'
import type { TrafficNet } from './traffic-net'

const { place, before, lean, wheels, finish, lamps, look } = carNumbers
const fullTurn = Math.PI * 2
/** Radians that the springs give per metre per second squared, the most of it, and how much of the way they go per second */
const springs = { pitch: 0.0065, roll: 0.011, most: 0.032, quick: 5 }
const sharpestSteer = 0.58
/** Seconds of an indicator from one flash to the next */
const blinkTime = 0.7
/** Metres per second between which the spokes of a wheel run into one another */
const blurred = { from: 2.5, to: 9 }
/** Light of the lamps by day and by night, next to full */
const power = { head: { day: 0.4, night: 0.9 }, tail: { day: 0.45, night: 0.9 }, brake: 1.7 }
/** Metres of snow on standing cars from which a rest stays on the roofs of driving ones, and share of the cars that carry any */
const roofs = { full: 0.12, share: 0.55 }

/** Where every driving car stands and how it leans, turns its wheels and shines, as the numbers that its shader reads */
export class CarPoses {
  /** carStride numbers per car, see carNumbers */
  readonly numbers: Float32Array
  private readonly cars: CarTraffic
  private readonly net: TrafficNet
  private readonly floor: TrafficFloor
  private readonly environment: Environment
  private readonly generation: Int32Array
  private readonly metres: Float64Array
  private clock = 0
  private night = 0
  private bank = 0

  constructor({ cars, net, floor, environment }: { cars: CarTraffic; net: TrafficNet; floor: TrafficFloor; environment: Environment }) {
    this.cars = cars
    this.net = net
    this.floor = floor
    this.environment = environment
    this.numbers = new Float32Array(cars.capacity * carStride)
    this.generation = new Int32Array(cars.capacity).fill(-1)
    this.metres = new Float64Array(cars.capacity)
  }

  /** Call once per picture, after the cars have moved */
  update({ seconds, roofSnow }: { seconds: number; roofSnow: number }) {
    const { cars, environment: { uniforms } } = this
    this.clock = (this.clock + seconds) % (blinkTime * 1000)
    this.night = Math.max(1 - uniforms.daylight.value, Math.min(uniforms.lamps.value, 1))
    const mess = Math.min(uniforms.slush.value * 0.4 + Math.min(uniforms.streetSnow.value * 5, 0.25) + uniforms.wetness.value * 0.12, 0.5)
    const rest = Math.min(roofSnow / roofs.full, 1)
    for (let car = 0; car < cars.capacity; car++) if (cars.route[car] >= 0) this.pose({ car, seconds, mess, rest })
  }

  private pose({ car, seconds, mess, rest }: { car: number; seconds: number; mess: number; rest: number }) {
    const { cars, numbers } = this
    const at = car * carStride
    const isNew = this.generation[car] !== cars.generation[car]
    if (isNew) this.dress({ car, at })
    else this.keepPast(at)
    this.stand({ car, at })
    this.roll({ car, at, seconds: isNew ? Infinity : seconds })
    this.shine({ car, at })
    const chance = numbers[at + finish + 3]
    numbers[at + finish + 1] = Math.min(0.12 + ((chance * 211) % 1) ** 2 * 0.4 + mess, 1)
    const isUnswept = (chance * 31) % 1 < roofs.share
    numbers[at + look + 1] = isUnswept ? rest * (0.35 + ((chance * 173) % 1) * 0.5) : 0
    if (isNew) this.keepPast(at)
  }

  private dress({ car, at }: { car: number; at: number }) {
    const { cars, numbers } = this
    this.generation[car] = cars.generation[car]
    this.metres[car] = cars.metres[car]
    paintCar({ body: cars.body[car], chance: cars.chance[car], numbers, at })
    numbers[at + wheels] = cars.chance[car] * fullTurn
  }

  private keepPast(at: number) {
    const { numbers } = this
    for (let i = 0; i < 4; i++) numbers[at + before + i] = numbers[at + place + i]
    numbers[at + wheels + 2] = numbers[at + wheels]
    numbers[at + wheels + 3] = numbers[at + wheels + 1]
  }

  /** All wheels on the ground */
  private stand({ car, at }: { car: number; at: number }) {
    const { cars, numbers } = this
    const { front, rear } = parkedVehicles[cars.body[car]].body.wheel
    const ahead = this.heightAt({ car, away: front })
    const tilt = this.bank
    const behind = this.heightAt({ car, away: rear })
    const slope = (ahead - behind) / (front - rear)
    const yaw = -cars.heading[car]
    numbers[at + place] = cars.x[car]
    numbers[at + place + 1] = behind - rear * slope
    numbers[at + place + 2] = cars.z[car]
    numbers[at + place + 3] = yaw
    numbers[at + lean] = slope
    numbers[at + lean + 1] = (tilt + this.bank) / 2
    numbers[at + finish + 2] = yaw
  }

  /** Height of the road some metres before or behind the middle of a car; leaves the slope to the side in bank */
  private heightAt({ car, away }: { car: number; away: number }) {
    const { cars, floor, net } = this
    const { cells, at } = net.routes[cars.route[car]]
    const metres = cars.metres[car] + away
    let cell = cars.cell[car]
    while (cell > 0 && at[cell] > metres) cell--
    while (cell < cells.length - 1 && at[cell + 1] < metres) cell++
    const share = (metres - at[cell]) / (at[cell + 1] - at[cell])
    const key = cells[cell] * 2
    const inside = MathUtils.clamp(share, 0, 1)
    this.bank = floor.bank[key] + (floor.bank[key + 1] - floor.bank[key]) * inside
    return floor.height[key] + (floor.height[key + 1] - floor.height[key]) * share
  }

  /** Wheels and springs */
  private roll({ car, at, seconds }: { car: number; at: number; seconds: number }) {
    const { cars, numbers } = this
    const { wheel: { radius, front, rear } } = parkedVehicles[cars.body[car]].body
    const { lean: soft } = carBodies[cars.body[car]]
    const speed = cars.speed[car]
    numbers[at + wheels] = (numbers[at + wheels] + (cars.metres[car] - this.metres[car]) / radius) % fullTurn
    this.metres[car] = cars.metres[car]
    numbers[at + wheels + 1] = MathUtils.clamp(Math.atan(cars.bend[car] * (front - rear)), -sharpestSteer, sharpestSteer)
    const share = 1 - Math.exp(-springs.quick * seconds)
    const pitch = MathUtils.clamp(cars.thrust[car] * springs.pitch * soft, -springs.most, springs.most)
    const roll = MathUtils.clamp(-cars.bend[car] * speed * speed * springs.roll * soft, -springs.most, springs.most)
    numbers[at + lean + 2] += (pitch - numbers[at + lean + 2]) * share
    numbers[at + lean + 3] += (roll - numbers[at + lean + 3]) * share
    numbers[at + look] = MathUtils.smoothstep(speed, blurred.from, blurred.to)
  }

  private shine({ car, at }: { car: number; at: number }) {
    const { cars, numbers, night } = this
    const signal = cars.signal[car]
    const isLit = (this.clock / blinkTime + numbers[at + finish + 3] * 7) % 1 < 0.5
    numbers[at + lamps] = MathUtils.lerp(power.head.day, power.head.night, night)
    numbers[at + lamps + 1] = MathUtils.lerp(power.tail.day, power.tail.night, night) + (cars.isBraking(car) ? power.brake : 0)
    numbers[at + lamps + 2] = signal < 0 && isLit ? 1 : 0
    numbers[at + lamps + 3] = signal > 0 && isLit ? 1 : 0
  }
}
