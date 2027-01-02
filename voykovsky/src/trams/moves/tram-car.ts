import type { BufferGeometry, SkinnedMesh } from 'three/webgpu'
import type { Movers } from '../../movers/movers'
import { addTramSign } from '../add-tram-sign'
import { Tram, type TramModel } from '../tram'
import type { createTramMaterials } from '../create-tram-materials'
import { findDoorShare } from './find-door-share'
import type { TramMoment } from './find-tram-moment'
import type { Turn } from './find-turns'
import type { TramKindName, TramRun } from './plan-day'
import type { TrackPath } from './track-path'
import { TramLight } from './tram-light'
import { TramPoser } from './tram-poser'
import type { TramType } from './tram-type'

/** What the whole area shares: 0 by day and 1 at night, and grey slush on the streets */
export interface TramSurroundings { night: number; slush: number }

/** Display, inside, head and tail lamps by day and at night */
const lamps = { day: [0.9, 0.02, 0.35, 0.3], night: [2.2, 0.4, 0.8, 0.8] }
const brakeLamp = 1.6
/** Seconds of one blink, brightness, and seconds that the doors warn before they close */
const blink = { length: 0.7, strength: 1.5, warn: 5.5 }
const dirt = { usual: 0.55, slushy: 0.35 }
/** Letters are seen from further away than fine parts; steps are changed a little later on the way back */
const [signReach, slack] = [100, 3]

/** One tram of the scene, lent to a run of the plan from its entry until it leaves */
export class TramCar {
  run: TramRun | undefined = undefined
  /** Whether it was in the last picture */
  isSeen = false
  readonly tram: Tram
  private readonly poser: TramPoser
  private readonly sign: SkinnedMesh
  private readonly light: TramLight
  private doors = 0
  private isNear = true

  constructor(readonly kind: TramKindName, private readonly type: TramType, { model, materials, sign, movers }: { model: TramModel; materials: ReturnType<typeof createTramMaterials>; sign: BufferGeometry; movers: Movers }) {
    this.tram = new Tram(model, materials)
    this.sign = addTramSign({ tram: this.tram, geometry: sign, material: materials.painted })
    this.poser = new TramPoser(this.tram, type)
    this.light = new TramLight({ tram: this.tram, type, outline: model.far.painted, movers })
  }

  get group() {
    return this.tram.group
  }

  lend({ run, sign }: { run: TramRun; sign: BufferGeometry }) {
    this.run = run
    this.sign.geometry = sign
  }

  pose({ path, metres }: { path: TrackPath; metres: number }) {
    this.poser.pose({ path, metres })
  }

  /** Makes the pose just set the one of the picture before, for a tram that comes into sight; otherwise it would smear */
  forgetPast() {
    this.group.updateMatrixWorld(true)
    this.sign.skeleton.update()
  }

  setDistance(distance: number) {
    const isNear = distance < this.type.near + (this.isNear ? slack : 0)
    if (isNear !== this.isNear) this.tram.setNear(isNear)
    this.isNear = isNear
    this.sign.visible = distance < signReach
  }

  /** Doors, blinkers and lamps; brakes is true while the tram slows down */
  signal({ moment: { metres, stop, since, until }, turns, seconds, brakes, surroundings: { night, slush } }: { moment: TramMoment; turns: Turn[]; seconds: number; brakes: boolean; surroundings: TramSurroundings }) {
    const share = stop < 0 ? 0 : findDoorShare({ since, until })
    if (share !== this.doors) this.tram.openDoors(share)
    this.doors = share
    const isBraking = brakes || stop >= 0
    this.light.brake(isBraking)
    const { state } = this.tram
    const { day, night: dark } = lamps
    state.lamps.set(day[0] + (dark[0] - day[0]) * night, day[1] + (dark[1] - day[1]) * night, day[2] + (dark[2] - day[2]) * night, day[3] + (dark[3] - day[3]) * night + (isBraking ? brakeLamp : 0))
    const half = this.type.length / 2
    let side = 0
    for (const turn of turns) if (metres + half > turn.from && metres - half < turn.to) side = turn.side
    const isLit = seconds % blink.length < blink.length / 2
    const warns = stop >= 0 && until < blink.warn && share > 0
    state.signals.set(warns ? (isLit ? 1.2 : 0.1) : share * 0.6, side < 0 && isLit ? blink.strength : 0, side > 0 && isLit ? blink.strength : 0, dirt.usual + dirt.slushy * slush)
  }
}
