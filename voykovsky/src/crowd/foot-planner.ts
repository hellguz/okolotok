import type { PeopleState } from '../people/people-state'
import type { FootGround } from './foot-ground'

/** Measures of the walk as shares of one round of two steps or of the stride; a foot in the air before late belongs to the step that should have ended, and one on the ground after landed has begun the next. behind is how far back a leg reaches, as a share of the height */
const walk = { stands: 0.6, ahead: 0.24, heelDown: 0.1, heelUp: 0.34, late: 0.34, landed: 0.8, behind: 0.32 }
/** Radians: toes up as the heel lands, heel up as the toes leave, toes turned out */
const tilt = { strike: -0.33, leave: 0.96, out: 0.1, fastest: 14 }
/** Metres between a foot and the middle line in a walk, on ice or in snow, and while standing */
const track = { walk: 0.065, wide: 0.13, stand: 0.105 }
/** Seconds of a step that only puts a foot in place, and how far off it may be before: metres and radians. No foot swings in less than the fastest time, or hangs in the air for longer than the slowest */
const settle = { seconds: 0.36, fastest: 0.16, slowest: 0.6, far: 0.11, turned: 0.45 }
/** How a foot swings: speed at which it leaves and lands against its mean one, and the shares of the swing in which toes stretch and the foot turns level and up again for the heel */
const swinging = { leaves: 0.7, lands: 0.15, stretched: 0.3, level: 0.62, turnsUp: 0.45 }
/** Metres between the lowest part of a swinging shoe and flat ground, and more for each metre of snow that people wade through; the difference in height that counts as an edge */
const lift = { flat: 0.022, wade: 1.1 }
const elderlyLift = { flat: 0.015, wade: 0.85 }
const edge = 0.05
/** Metres of an edge above which a foot is lifted no higher over it, as at the doors of old trams */
const highest = 0.3
/** Places to try for a foothold, metres along the shoe */
const tries = [0, -0.07, 0.07, -0.14, 0.14]
/** Metres that the front foot slides when somebody slips, and the share of the slip in which it does */
const slide = { far: 0.22, until: 0.35 }
/** Share of the drawn snow that always stays under a shoe */
const packed = 0.25
/** Share of their height that people sink in at most: children are light */
const deepest = 0.15
/** Share of their height that people step up at most on snow: a higher heap gives way under the shoe */
const tallest = 0.07

export interface FootShape { height: number; heel: number; ball: number; tip: number }

/** Puts the feet of everybody down: a foot that carries stays where it is, rolls over heel and ball, and swings to the next foothold, up kerbs and stairs too. All lists have two entries per person, left and right */
export class FootPlanner {
  /** Ankles in metres of the model, turn of the foot about y as rotation.y, tilt of foot and toes (positive is tips down) */
  readonly x: Float32Array
  readonly y: Float32Array
  readonly z: Float32Array
  readonly yaw: Float32Array
  readonly pitch: Float32Array
  readonly toe: Float32Array
  /** 1 while the foot carries, with the place on the ground under its ankle */
  readonly down: Uint8Array
  readonly spotX: Float32Array
  readonly spotY: Float32Array
  readonly spotZ: Float32Array
  /** Metres that the snow around the shoe rises above its sole */
  readonly sunk: Float32Array
  private state: PeopleState
  private ground: FootGround
  private spotYaw: Float32Array
  private slope: Float32Array
  /** Above 0 between footholds with no hard edge to clear: 1 if the next one is on snow, 2 if the last one was, or both */
  private loose: Uint8Array
  /** Share of the round at the last picture, and progress of the swing */
  private round: Float32Array
  private swung: Float32Array
  private from: Record<'x' | 'y' | 'z' | 'yaw' | 'pitch', Float32Array>
  /** How much of a walk it is, 0 while standing; one per person */
  readonly gait: Float32Array
  private slid: Float32Array
  private slipping: Int8Array
  /** What probe() found: height and slope of a foothold, its height difference, and the snow there */
  private found = { y: 0, slope: 0, uneven: 0, sunk: 0, lies: 0 }

  constructor({ state, ground }: { state: PeopleState; ground: FootGround }) {
    const feet = state.capacity * 2
    this.state = state
    this.ground = ground
    this.x = new Float32Array(feet)
    this.y = new Float32Array(feet)
    this.z = new Float32Array(feet)
    this.yaw = new Float32Array(feet)
    this.pitch = new Float32Array(feet)
    this.toe = new Float32Array(feet)
    this.down = new Uint8Array(feet)
    this.spotX = new Float32Array(feet)
    this.spotY = new Float32Array(feet)
    this.spotZ = new Float32Array(feet)
    this.sunk = new Float32Array(feet)
    this.spotYaw = new Float32Array(feet)
    this.slope = new Float32Array(feet)
    this.loose = new Uint8Array(feet)
    this.round = new Float32Array(feet)
    this.swung = new Float32Array(feet)
    this.from = { x: new Float32Array(feet), y: new Float32Array(feet), z: new Float32Array(feet), yaw: new Float32Array(feet), pitch: new Float32Array(feet) }
    this.gait = new Float32Array(state.capacity)
    this.slid = new Float32Array(state.capacity)
    this.slipping = new Int8Array(state.capacity).fill(-1)
  }

  /** Stands somebody where their round of steps has them, for whoever was not followed before */
  place(person: number, shape: FootShape, scale: number) {
    const { state } = this
    this.gait[person] = state.speed[person] > 0 ? 1 : 0
    this.slid[person] = 0
    this.slipping[person] = -1
    for (let side = 0; side < 2; side++) {
      const foot = person * 2 + side
      const q = (state.phase[person] + side * 0.5) % 1
      const isWalking = state.speed[person] > 0
      const stands = this.findStanding(person)
      // a foot in the air starts as if it had just left
      const passed = isWalking ? q * state.stride[person] - this.findAhead(person) : 0
      this.round[foot] = q
      this.aim(foot, -passed, 0)
      this.probe(foot, shape, scale)
      this.spotY[foot] = this.found.y
      this.slope[foot] = this.found.slope
      this.sunk[foot] = this.found.sunk
      this.down[foot] = 1
      this.pitch[foot] = this.slope[foot] + tilt.strike
      this.roll({ foot, shape, scale, round: Math.min(q, stands), seconds: Infinity })
      if (isWalking && q > stands) this.leave(foot, (q - stands) / (1 - stands))
    }
    for (let side = 0; side < 2; side++) if (this.down[person * 2 + side] === 0) this.swing(person * 2 + side, shape, scale, 0, true)
  }

  /** Once per picture for everybody who is drawn. isNear looks for good footholds */
  update({ person, shape, scale, seconds, isNear }: { person: number; shape: FootShape; scale: number; seconds: number; isNear: boolean }) {
    const { state, gait } = this
    const isWalking = state.speed[person] > 0.05 && state.seat[person] < 0.3
    gait[person] += ((isWalking ? 1 : 0) - gait[person]) * Math.min(seconds * 9, 1)
    this.slip(person, seconds)
    for (let side = 0; side < 2; side++) {
      const foot = person * 2 + side
      const q = (state.phase[person] + side * 0.5) % 1
      const passed = (q - this.round[foot] + 1) % 1
      const hasWrapped = q < this.round[foot] && passed < 0.5
      this.round[foot] = q
      // whoever slows down has put this foot down early, so that it only begins to carry: flat, until the body has come over it
      const carried = this.down[foot] === 1 && q > walk.heelUp && q < walk.landed && this.isAhead(foot) ? walk.heelUp : q
      if (this.down[foot] === 1 && this.mustLeave(foot, carried, isWalking)) this.leave(foot, 0)
      if (this.down[foot] === 1) {
        if (!isWalking) this.rest(foot, shape, scale, seconds)
        this.roll({ foot, shape, scale, round: carried, seconds })
        continue
      }
      const isLate = !isWalking || q < walk.late
      const share = isLate ? seconds / (settle.seconds * (isWalking ? 0.5 : 1)) : ((1 - this.swung[foot]) * passed) / Math.max(1 - q + passed, 1e-4)
      // a leg that is left far behind by a turn waits for this foot
      const hurry = this.isTooFar(foot ^ 1) ? 2.5 : 1
      this.swung[foot] = hasWrapped && this.swung[foot] > 0.8 ? 1 : Math.min(this.swung[foot] + Math.min(Math.max(share * hurry, seconds / settle.slowest), seconds / settle.fastest), 1)
      this.swing(foot, shape, scale, seconds, isNear)
      if (this.swung[foot] >= 1) {
        this.down[foot] = 1
        this.roll({ foot, shape, scale, round: q < walk.late ? q : 0, seconds })
      }
    }
  }

  /** Where a carrying foot is on flat ground at this share of the round, for the height of the hips: metres of the ankle ahead of the body and above the ground */
  measureStance({ person, shape, scale, round, into }: { person: number; shape: FootShape; scale: number; round: number; into: { ahead: number; above: number } }) {
    const turn = this.findTilt(person, round)
    const pivot = turn > 0 ? shape.ball : -shape.heel
    into.ahead = this.findAhead(person) - round * this.state.stride[person] + (pivot + shape.height * Math.sin(turn) - pivot * Math.cos(turn)) * scale
    into.above = (shape.height * Math.cos(turn) + pivot * Math.sin(turn)) * scale
  }

  /** Whoever stands comes up with falling snow, and down as it melts */
  private rest(foot: number, shape: FootShape, scale: number, seconds: number) {
    this.probe(foot, shape, scale)
    this.spotY[foot] += (this.found.y - this.spotY[foot]) * Math.min(seconds * 2, 1)
    this.sunk[foot] = this.found.sunk
  }

  private mustLeave(foot: number, q: number, isWalking: boolean) {
    const person = foot >> 1
    const other = foot ^ 1
    const turned = Math.abs(shorten(this.spotYaw[foot] - this.findYaw(foot)))
    if (isWalking) {
      return (q >= this.findStanding(person) && q < walk.landed) || ((this.isTooFar(foot) || turned > 1.1) && this.down[other] === 1)
    }
    if (this.down[other] === 0) return false
    const [wasX, wasZ] = [this.spotX[foot], this.spotZ[foot]]
    const wasYaw = this.spotYaw[foot]
    this.aim(foot, this.findSeatReach(person), 1)
    const off = Math.hypot(this.spotX[foot] - wasX, this.spotZ[foot] - wasZ)
    this.spotX[foot] = wasX
    this.spotZ[foot] = wasZ
    this.spotYaw[foot] = wasYaw
    return off > settle.far || turned > settle.turned
  }

  private isTooFar(foot: number) {
    const { state } = this
    const person = foot >> 1
    return this.down[foot] === 1 && Math.hypot(this.spotX[foot] - state.x[person], this.spotZ[foot] - state.z[person]) > Math.max(state.stride[person] * 0.42, 0.3)
  }

  private isAhead(foot: number) {
    const { x, z, heading } = this.state
    const person = foot >> 1
    return (this.spotX[foot] - x[person]) * Math.sin(heading[person]) - (this.spotZ[foot] - z[person]) * Math.cos(heading[person]) > 0
  }

  private leave(foot: number, swung: number) {
    this.down[foot] = 0
    this.swung[foot] = swung
    this.loose[foot] = (this.loose[foot] & 1) << 1
    this.from.x[foot] = this.x[foot]
    this.from.y[foot] = this.y[foot]
    this.from.z[foot] = this.z[foot]
    this.from.yaw[foot] = this.yaw[foot]
    this.from.pitch[foot] = this.pitch[foot]
  }

  /** A foot that carries: first on its heel, then flat, then over the ball */
  private roll({ foot, shape, scale, round, seconds }: { foot: number; shape: FootShape; scale: number; round: number; seconds: number }) {
    const person = foot >> 1
    const was = this.pitch[foot] - this.slope[foot]
    const wish = this.findTilt(person, round < walk.landed ? round : 0) * this.gait[person]
    // toes that are down stay down until the next step
    const goal = wish < 0 ? Math.max(wish, Math.min(was, 0)) : wish
    const turn = was + Math.min(Math.max(goal - was, -tilt.fastest * seconds), tilt.fastest * seconds)
    this.tip(foot, shape, scale, Math.min(turn, 0), Math.max(turn, 0))
  }

  /** Tilt of a carrying shoe in a walk at this share of the round */
  private findTilt(person: number, round: number) {
    const soft = this.findSoftness(person)
    if (round < walk.heelDown) return tilt.strike * soft * (1 - round / walk.heelDown)
    const over = Math.min(Math.max((round - walk.heelUp) / (this.findStanding(person) - walk.heelUp), 0), 1)
    return tilt.leave * (0.35 + 0.65 * soft) * over * over
  }

  /** Turns the shoe about the edge of its heel (back, negative) or about its ball (up), which stay in place */
  private tip(foot: number, shape: FootShape, scale: number, back: number, up: number) {
    const slope = this.slope[foot]
    const pivot = (up > 0 ? shape.ball : -shape.heel) * scale
    const turn = slope + back + up
    const height = shape.height * scale
    const along = pivot * Math.cos(slope) + height * Math.sin(turn) - pivot * Math.cos(turn)
    const yaw = this.spotYaw[foot]
    this.x[foot] = this.spotX[foot] + Math.sin(yaw) * along
    this.z[foot] = this.spotZ[foot] + Math.cos(yaw) * along
    this.y[foot] = this.spotY[foot] - pivot * Math.sin(slope) + height * Math.cos(turn) + pivot * Math.sin(turn)
    this.yaw[foot] = yaw
    this.pitch[foot] = turn
    this.toe[foot] = up > 0 ? slope : turn
  }

  private swing(foot: number, shape: FootShape, scale: number, seconds: number, isNear: boolean) {
    const { state, from } = this
    const person = foot >> 1
    const s = this.swung[foot]
    const isWalking = this.gait[person] > 0.5
    const q = this.round[foot]
    // the body goes on until the foot lands; a foot that is late lands where it should stand by now
    const left = q < walk.late ? -q : 1 - q
    const goes = Math.min(state.stride[person] * left, state.speed[person] * settle.slowest * (1 - s))
    const ahead = isWalking ? this.findAhead(person) + goes : this.findSeatReach(person)
    const [oldX, oldY, oldZ] = [this.spotX[foot], this.spotY[foot], this.spotZ[foot]]
    const [oldYaw, oldSlope] = [this.spotYaw[foot], this.slope[foot]]
    this.aim(foot, ahead, isWalking ? 0 : 1)
    if (isNear) this.seekFoothold(foot, shape, scale)
    // late in the swing the shoe has chosen its place, unless the body turns away from it, sets out or stops
    const isOpen = s < 0.45 || seconds === 0
    const isAstray = !isOpen && s < 0.9 && Math.hypot(this.spotX[foot] - oldX, this.spotZ[foot] - oldZ) > 0.06
    const follow = isOpen ? 1 : isAstray ? Math.min(seconds * 14, 1) : 0
    this.spotX[foot] = oldX + (this.spotX[foot] - oldX) * follow
    this.spotZ[foot] = oldZ + (this.spotZ[foot] - oldZ) * follow
    this.spotYaw[foot] = oldYaw + shorten(this.spotYaw[foot] - oldYaw) * follow
    if (follow > 0) {
      this.probe(foot, shape, scale)
      this.giveWay(foot)
      this.loose[foot] = (this.loose[foot] & 2) | (this.found.lies > edge ? 1 : 0)
    }
    this.spotY[foot] = follow > 0 ? this.found.y : oldY
    this.slope[foot] = follow > 0 ? this.found.slope : oldSlope
    if (follow > 0) this.sunk[foot] = this.found.sunk
    const soft = this.findSoftness(person) * this.gait[person]
    // where the shoe will be as its heel lands
    this.tip(foot, shape, scale, tilt.strike * soft, 0)
    const [endX, endY, endZ, endYaw, endPitch] = [this.x[foot], this.y[foot], this.z[foot], this.yaw[foot], this.pitch[foot]]
    // a foot that has rolled over its ball is on its way already, one that stood flat starts from rest
    const leaves = swinging.leaves * Math.min(Math.max(from.pitch[foot], 0) / 0.7, 1)
    const lands = swinging.lands * this.gait[person]
    const way = s * (leaves + s * (3 - 2 * leaves - lands + s * (leaves + lands - 2)))
    const lowest = from.y[foot] - findAnkle(shape, from.pitch[foot], 0) * scale
    const landsAt = endY - findAnkle(shape, endPitch, 1) * scale
    const rise = landsAt - lowest
    const sinks = this.loose[foot] > 0 ? 0.1 : 0.35
    // up a step the foot rises before it goes ahead, down a step it sinks last
    const climb = rise > edge ? ease(Math.min(s * 1.8, 1)) : rise < -edge ? ease(Math.max((s - sinks) / (1 - sinks), 0)) : way
    const { flat, wade } = state.age[person] === 3 ? elderlyLift : lift
    const over = flat * (isWalking ? 1 : 0.8) + Math.min(state.wade[person], state.height[person] * deepest) * wade + Math.min(Math.max(Math.abs(rise) - edge, 0), highest) * (this.loose[foot] > 0 ? 0.2 : 0.5)
    this.x[foot] = from.x[foot] + (endX - from.x[foot]) * way
    this.z[foot] = from.z[foot] + (endZ - from.z[foot]) * way
    const pitch = from.pitch[foot] * (1 - ease(Math.min(s / swinging.level, 1))) + endPitch * ease(Math.max((s - swinging.turnsUp) / (1 - swinging.turnsUp), 0))
    this.yaw[foot] = from.yaw[foot] + shorten(endYaw - from.yaw[foot]) * way
    this.pitch[foot] = pitch
    // the ankle is as high as heel or toes need it
    this.y[foot] = lowest + rise * climb + findAnkle(shape, pitch, s) * scale + Math.sin(Math.PI * s) * over * scale
    this.toe[foot] = pitch - Math.max(pitch, 0) * (1 - ease(Math.min(s / swinging.stretched, 1)))
  }

  /** Writes a place for the foot that is so far ahead of the body; isStanding from 0 to 1 */
  private aim(foot: number, ahead: number, isStanding: number) {
    const { state } = this
    const person = foot >> 1
    const heading = state.heading[person]
    const wide = Math.max(state.care[person], Math.min(state.wade[person] * 4, 1), state.age[person] === 3 ? 0.4 : 0)
    const size = state.height[person] / 1.75
    const half = (isStanding > 0 ? track.stand : track.walk + (track.wide - track.walk) * wide) * size * (foot % 2 === 0 ? 1 : -1)
    // the left of somebody who looks along (sin, -cos) is (-cos, -sin)
    // whoever turns while walking steps to where the body goes, not to where it looks
    const pace = Math.hypot(state.vx[person], state.vz[person])
    const isGoing = isStanding === 0 && pace > 0.4
    const [wayX, wayZ] = [isGoing ? state.vx[person] / pace : Math.sin(heading), isGoing ? state.vz[person] / pace : -Math.cos(heading)]
    this.spotX[foot] = state.x[person] + wayX * ahead - Math.cos(heading) * half
    this.spotZ[foot] = state.z[person] + wayZ * ahead - Math.sin(heading) * half
    this.spotYaw[foot] = this.findYaw(foot)
  }

  /** Moves the shoe along until it stands on one step, not across an edge */
  private seekFoothold(foot: number, shape: FootShape, scale: number) {
    const [x, z, yaw] = [this.spotX[foot], this.spotZ[foot], this.spotYaw[foot]]
    this.probe(foot, shape, scale)
    // snow gives way under the shoe, and a longer step up a heap would be a lunge
    if (this.found.lies > edge) return
    let best = Infinity
    let shift = 0
    for (let i = 0; i < tries.length; i++) {
      this.spotX[foot] = x + Math.sin(yaw) * tries[i] * scale
      this.spotZ[foot] = z + Math.cos(yaw) * tries[i] * scale
      this.probe(foot, shape, scale)
      const price = Math.max(this.found.uneven - edge, 0) + Math.abs(tries[i]) * 0.05
      if (price >= best) continue
      best = price
      shift = tries[i] * scale
      if (this.found.uneven < edge) break
    }
    this.spotX[foot] = x + Math.sin(yaw) * shift
    this.spotZ[foot] = z + Math.cos(yaw) * shift
  }

  /** Height and slope under the shoe: along the ground, or level on the highest part of an edge */
  private probe(foot: number, shape: FootShape, scale: number) {
    const { found, ground, state } = this
    const person = foot >> 1
    const level = state.level[person]
    const [x, z, yaw] = [this.spotX[foot], this.spotZ[foot], this.spotYaw[foot]]
    const [wayX, wayZ] = [Math.sin(yaw) * scale, Math.cos(yaw) * scale]
    const [heelX, heelZ, middleX, middleZ, tipX, tipZ] = [x - wayX * shape.heel, z - wayZ * shape.heel, x + wayX * 0.04, z + wayZ * 0.04, x + wayX * shape.tip, z + wayZ * shape.tip]
    // kerbs disappear below deep snow, so that its surface counts and not the ground
    const lies = ground.snowAt(level, middleX, middleZ)
    const heel = ground.height(level, heelX, heelZ) + (lies > 0 ? ground.snowAt(level, heelX, heelZ) : 0)
    const middle = ground.height(level, middleX, middleZ) + lies
    const tip = ground.height(level, tipX, tipZ) + (lies > 0 ? ground.snowAt(level, tipX, tipZ) : 0)
    found.lies = lies
    found.sunk = Math.min(state.wade[person], lies * (1 - packed), state.height[person] * deepest)
    const long = (shape.heel + shape.tip) * scale
    const line = heel + ((tip - heel) * (shape.heel + 0.04)) / (shape.heel + shape.tip)
    found.uneven = Math.max(heel, middle, tip) - Math.min(heel, middle, tip)
    const isEdge = Math.abs(middle - line) > 0.025 || found.uneven > 0.09
    found.slope = isEdge ? 0 : -Math.atan2(tip - heel, long)
    found.y = -found.sunk + (isEdge ? Math.max(heel, middle, tip) : heel + ((tip - heel) * shape.heel) / (shape.heel + shape.tip))
    if (!isEdge) found.uneven = 0
  }

  /** Lets the shoe sink into a heap of snow that is too high for one step from the other foot */
  private giveWay(foot: number) {
    const { found } = this
    const above = found.y - this.spotY[foot ^ 1] - tallest * this.state.height[foot >> 1]
    const deeper = Math.min(above, found.lies * (1 - packed) - found.sunk)
    if (deeper <= 0) return
    found.y -= deeper
    found.sunk += deeper
  }

  /** The front foot slides away and the other one catches the body */
  private slip(person: number, seconds: number) {
    const { state, slid, slipping } = this
    const slip = state.slip[person]
    if (slip <= 0 || seconds === 0) {
      slid[person] = 0
      slipping[person] = -1
      return
    }
    if (slipping[person] < 0 && slip < 0.1) {
      const [left, right] = [person * 2, person * 2 + 1]
      const isLeft = this.down[left] === 1 && (this.down[right] === 0 || this.round[left] < this.round[right])
      slipping[person] = isLeft ? 0 : 1
    }
    if (slipping[person] < 0) return
    const foot = person * 2 + slipping[person]
    if (this.down[foot] === 0) return
    const far = slide.far * ease(Math.min(slip / slide.until, 1))
    this.spotX[foot] += Math.sin(state.heading[person]) * (far - slid[person])
    this.spotZ[foot] -= Math.cos(state.heading[person]) * (far - slid[person])
    slid[person] = far
  }

  private findYaw(foot: number) {
    return Math.PI - this.state.heading[foot >> 1] + (foot % 2 === 0 ? tilt.out : -tilt.out)
  }

  /** Share of the round in which a foot carries: careful and old people keep both feet down longer, long steps end sooner */
  private findStanding(person: number) {
    const { care, age, height, stride } = this.state
    const longest = walk.ahead + (walk.behind * height[person]) / Math.max(stride[person], 0.1)
    return Math.max(Math.min(walk.stands + care[person] * 0.07 + (age[person] === 3 ? 0.03 : 0), longest), 0.52)
  }

  private findAhead(person: number) {
    return this.state.stride[person] * walk.ahead * (1 + this.state.care[person] * 0.1)
  }

  /** How much a foot rolls: 1 in a brisk walk, little on ice and in snow */
  private findSoftness(person: number) {
    const { care, wade, age } = this.state
    return Math.max((1 - care[person] * 0.8) * (1 - Math.min(wade[person] * 3, 0.7)) * (age[person] === 3 ? 0.65 : 1), 0)
  }

  private findSeatReach(person: number) {
    return this.state.seat[person] * 0.4 * (this.state.height[person] / 1.75)
  }
}

/** Metres of the ankle above the lowest part of a tilted shoe: the heel, or the ball that becomes the tip as the toes stretch */
function findAnkle({ height, heel, ball, tip }: FootShape, pitch: number, swung: number) {
  const pivot = pitch < 0 ? -heel : ball + (tip - ball) * ease(Math.min(swung / swinging.stretched, 1))
  return height * Math.cos(pitch) + pivot * Math.sin(pitch)
}

function ease(share: number) {
  return share * share * (3 - 2 * share)
}

/** An angle from half a round back to half a round ahead */
function shorten(angle: number) {
  return Math.atan2(Math.sin(angle), Math.cos(angle))
}
