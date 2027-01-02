import type { PeopleState } from '../people/people-state'
import { clipNames, type ClipName } from './create-clips'
import type { FootPlanner, FootShape } from './foot-planner'
import type { PersonBody } from './person-body'
import { pickShare } from './pick-share'

const clipCount = clipNames.length
const rows = new Map(clipNames.map((name, row) => [name, row]))
const [walkRow, hurryRow, carefulRow, deepRow, oldRow, standRow, sitRow] = (['walk', 'hurry', 'careful', 'deep', 'old', 'stand', 'sit'] satisfies ClipName[]).map((name) => rows.get(name) ?? 0)
/** Metres of the hips above a bench seat */
const bench = 0.52

/** Metres in the rest pose: length of a leg from hip to ankle, from the hips down to a hip joint and aside to it; the shoe */
interface Legs { reach: number; drop: number; aside: number; foot: FootShape }

/** Radians that the knee of a carrying leg is bent by: standing, walking, more as the weight comes onto it, and the most of what ice, deep snow and old age add; the shares of the round until which it gives way, and in which the weight goes from foot to foot */
const knees = { stands: 0.2, walks: 0.1, gives: 0.2, ice: 0.22, snow: 0.22, old: 0.13, givesUntil: 0.3, change: 0.12 }
/** Radians that hips tip by towards the free side, about as in the walking clips of create-clips.ts */
const tips = 0.06
/** Rounds of the clips for those who stand and sit, per second */
const breathing = 0.125
/** How fast hips follow a step up or down, and all else, per second */
const climbing = 7
const following = 40

/** Decides how the body of a person is held above the feet: which two clips are mixed, how high the hips are, and leaning, bowed or turned parts */
export class BodyPlanner {
  /** What plan() found for the last person it was asked for */
  readonly result = { clipA: 0, phaseA: 0, clipB: 0, phaseB: 0, mix: 0, hips: 0, lean: 0, bow: 0, spread: 0, look: 0 }
  /** 0 to 1, how much rain drives people */
  rain = 0
  private state: PeopleState
  private feet: FootPlanner
  /** Legs of every kind of body */
  private legs: Legs[] = []
  /** Metres above zero: hips, and the ground that carries them */
  private hips: Float32Array
  private bases: Float32Array
  private stance = { ahead: 0, above: 0 }
  private weights = new Float32Array(clipCount)
  private clock = 0

  constructor({ state, feet }: { state: PeopleState; feet: FootPlanner }) {
    this.state = state
    this.feet = feet
    this.hips = new Float32Array(state.capacity)
    this.bases = new Float32Array(state.capacity)
  }

  /** Before anybody with this body is planned */
  meet(number: number, body: PersonBody) {
    this.legs[number] = measureLegs(body)
  }

  tick(seconds: number) {
    this.clock = (this.clock + seconds) % 3600
  }

  /** isFresh for whoever was not followed in the last picture */
  plan({ person, body, scale, seconds, isFresh }: { person: number; body: number; scale: number; seconds: number; isFresh: boolean }) {
    this.mixClips(person)
    this.holdHips({ person, legs: this.legs[body], scale, seconds, isFresh })
    this.holdPosture(person)
  }

  private mixClips(person: number) {
    const { state, weights, result } = this
    const gait = this.feet.gait[person]
    const seat = state.seat[person]
    const care = state.care[person]
    const deep = Math.min(Math.max((state.wade[person] - 0.07) / 0.18, 0), 1) * (1 - care)
    const old = state.age[person] === 3 ? 0.9 * (1 - Math.max(care, deep)) : 0
    const hurry = state.age[person] === 3 || state.age[person] === 1 ? 0 : Math.min(this.rain * 2.5, 0.8) * (1 - Math.max(care, deep))
    weights.fill(0)
    const special = Math.min(care + deep + old + hurry, 1)
    const all = Math.max(care + deep + old + hurry, 1)
    weights[walkRow] = (1 - special) * gait
    weights[hurryRow] = (hurry / all) * gait
    weights[carefulRow] = (care / all) * gait
    weights[deepRow] = (deep / all) * gait
    weights[oldRow] = (old / all) * gait
    weights[standRow] = (1 - gait) * (1 - seat)
    weights[sitRow] = seat * (1 - gait)
    const first = findHeaviest(weights, -1, -1)
    const second = findHeaviest(weights, first, -1)
    // the third one counts against both, so that nothing jumps when two change places
    const third = weights[findHeaviest(weights, first, second)]
    const [a, b] = [weights[first] - third, weights[second] - third]
    const breath = (this.clock * breathing + pickShare(state.look[person], 11)) % 1
    result.clipA = first
    result.clipB = second
    result.phaseA = first >= standRow ? breath : state.phase[person]
    result.phaseB = second >= standRow ? breath : state.phase[person]
    result.mix = a + b > 1e-4 ? b / (a + b) : 0
  }

  /** Over the foot that carries, lower while both do, and never higher than the legs reach */
  private holdHips({ person, legs, scale, seconds, isFresh }: { person: number; legs: Legs; scale: number; seconds: number; isFresh: boolean }) {
    const { state, feet, bases, hips } = this
    const [left, right] = [person * 2, person * 2 + 1]
    const gait = feet.gait[person]
    const slip = state.slip[person]
    const front = state.phase[person] < 0.5 ? left : right
    const carries = feet.down[front] === 1 ? front : front ^ 1
    const ground = gait > 0.5 ? feet.spotY[carries] : Math.min(feet.spotY[left], feet.spotY[right])
    bases[person] = isFresh ? ground : bases[person] + (ground - bases[person]) * Math.min(seconds * climbing, 1)
    const standing = (legs.foot.height + legs.reach * Math.cos(knees.stands / 2)) * scale
    const above = gait > 0.01 ? standing + (this.findWalkingHeight(person, legs, scale) - standing) * gait : standing
    const most = Math.min(this.findMost(left, legs, scale), this.findMost(right, legs, scale))
    const wish = Math.min(bases[person] + above + legs.drop * scale, most) - Math.sin(Math.PI * Math.min(slip * 1.4, 1)) * 0.08
    const seat = state.seat[person]
    const goal = wish + (state.y[person] + bench - wish) * seat
    hips[person] = isFresh ? goal : hips[person] + (goal - hips[person]) * Math.min(seconds * following, 1)
    this.result.hips = hips[person]
  }

  /** Metres of the hip joints above flat ground: the knee of the leg that carries is nearly straight, gives way a little as the weight comes onto it, and the way from foot to foot goes up and down by itself */
  private findWalkingHeight(person: number, legs: Legs, scale: number) {
    const { state } = this
    const round = state.phase[person] % 0.5
    const bent = knees.walks + Math.max(state.care[person] * knees.ice, Math.min(state.wade[person] / 0.25, 1) * knees.snow, state.age[person] === 3 ? knees.old : 0)
    const gives = round < knees.givesUntil ? knees.gives * Math.sin((Math.PI * round) / knees.givesUntil) ** 2 : 0
    // the hip over the foot that carries is the higher one
    const own = this.findHeight({ person, legs, scale, round, knee: bent + gives }) - legs.aside * scale * tips * Math.sin(Math.PI * 2 * round)
    const beside = Math.min(round, 0.5 - round) / knees.change
    if (beside >= 1) return own
    // both feet carry: as high as the one behind and the one ahead allow
    const both = Math.min(this.findHeight({ person, legs, scale, round: 0.5, knee: bent }), this.findHeight({ person, legs, scale, round: 0, knee: bent }))
    return both + (own - both) * beside * beside * (3 - 2 * beside)
  }

  /** Metres of the hip joint above flat ground over a foot at this share of the round with the knee bent by so many radians */
  private findHeight({ person, legs, scale, round, knee }: { person: number; legs: Legs; scale: number; round: number; knee: number }) {
    this.feet.measureStance({ person, shape: legs.foot, scale, round, into: this.stance })
    const long = legs.reach * scale * Math.cos(knee / 2)
    return this.stance.above + Math.sqrt(Math.max(long * long - this.stance.ahead * this.stance.ahead, long * long * 0.4))
  }

  /** Metres above zero at which the leg of this foot is straight */
  private findMost(foot: number, legs: Legs, scale: number) {
    const { state, feet } = this
    const person = foot >> 1
    const heading = state.heading[person]
    const long = legs.reach * scale
    const out = legs.aside * scale * (foot % 2 === 0 ? 1 : -1)
    const beside = Math.min(Math.hypot(feet.x[foot] - state.x[person] + Math.cos(heading) * out, feet.z[foot] - state.z[person] + Math.sin(heading) * out), long * 0.9)
    return feet.y[foot] + Math.sqrt(long * long * 0.994 - beside * beside) + legs.drop * scale
  }

  private holdPosture(person: number) {
    const { state, result, clock } = this
    const look = state.look[person]
    const slip = state.slip[person]
    const caught = slip > 0 ? Math.sin(Math.PI * Math.min(slip * 1.15, 1)) : 0
    const isChild = state.age[person] === 1
    const covered = state.cover[person] === 2 ? 0.3 : 1
    result.lean = (pickShare(look, 12) - 0.35) * 0.09 - caught * 0.32 + Math.min(state.speed[person] * 0.012, 0.03)
    result.bow = (pickShare(look, 13) - 0.4) * 0.16 + this.rain * 0.28 * covered
    result.spread = pickShare(look, 14) * 0.08 + caught * 0.95 + (isChild ? 0.06 : 0)
    // now and then somebody looks aside
    const turn = Math.sin(clock * (0.21 + pickShare(look, 15) * 0.2) + look)
    result.look = turn * turn * turn * (isChild ? 0.6 : 0.4) * (1 - state.care[person] * 0.7)
  }
}

function findHeaviest(weights: Float32Array, not: number, nor: number) {
  let heaviest = -1
  for (let i = 0; i < weights.length; i++) if (i !== not && i !== nor && (heaviest < 0 || weights[i] > weights[heaviest])) heaviest = i
  return heaviest
}

function measureLegs({ joints, foot: shoe }: PersonBody): Legs {
  const [hips, thigh, shin, foot] = [1, 16, 17, 18].map((bone) => joints.subarray(bone * 3, bone * 3 + 3))
  return { reach: findDistance(thigh, shin) + findDistance(shin, foot), drop: hips[1] - thigh[1], aside: thigh[0], foot: shoe }
}

function findDistance(a: Float32Array, b: Float32Array) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}
