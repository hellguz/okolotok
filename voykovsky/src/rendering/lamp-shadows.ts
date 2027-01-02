import { type Scene, Vector3, type WebGPURenderer } from 'three/webgpu'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { LampMaps } from './lamp-maps'
import { lampFaces } from './read-lamp-shadow'
import type { StreetLamps } from './street-lamps'

/** lamp is -1 while the slot is free, drawn counts its finished faces, stale those that show an older state, from is how far the walker was when it was drawn; number is its place among the small or the large ones */
interface Slot { number: number; isLarge: boolean; lamp: number; drawn: number; stale: number; fade: number; from: number }

/** Share by which a shadow appears or goes in one frame */
const fadeStep = 0.05
/** Metres by which a lamp must be nearer than another one to take over its map */
const loyalty = 4
/** Metres the walker goes before the lamps are chosen again */
const stride = 1
/** Trees have fewer boughs beyond the first distance, so such a map is drawn again within the second */
const coarse = { from: 50, to: 38 }
/** Large maps wait until lamps this many metres farther away have their small one */
const patienceForSharp = 20
/** Pictures in daylight after which the memory is given back */
const patience = 300

/** Shadow maps of the street lamps and the lamps above doors around the walker: a small one for each, and a large one besides for the nearest, so that shadows only become sharper on the way there. Lamps and houses never move, so a map is drawn once, one of its three faces per frame, and kept until its lamp is far away. By day there are none */
export class LampShadows {
  /** off, near or all, see config.lampShadows; takes effect at once */
  step = config.lampShadows.step
  /** False hides them all; the chosen step stays */
  isShown = true
  private renderer: WebGPURenderer
  private scene: Scene
  private lamps: StreetLamps
  private environment: Environment
  private maps: LampMaps | undefined = undefined
  private slots: Slot[] = createSlots()
  /** Lamps that shall have a small map, nearest first, and those of them that shall have a large one */
  private wanted: { small: number[]; large: number[] } = { small: [], large: [] }
  private chosenAt = new Vector3(Infinity, 0, 0)
  private chosenStep = ''
  private unused = 0

  constructor({ renderer, scene, lamps, environment }: { renderer: WebGPURenderer; scene: Scene; lamps: StreetLamps; environment: Environment }) {
    this.renderer = renderer
    this.scene = scene
    this.lamps = lamps
    this.environment = environment
  }

  /** Finished maps, and those still waiting to be drawn */
  get progress() {
    const ready = this.slots.filter(({ lamp, drawn }) => lamp >= 0 && drawn === lampFaces.length).length
    return { ready, waiting: this.wanted.small.length + this.wanted.large.length - ready, stale: this.slots.reduce((sum, { stale }) => sum + stale, 0) }
  }

  /** Call when something that casts shadows has changed; the maps are drawn again one after the other */
  redraw() {
    for (const slot of this.slots) slot.stale = slot.drawn
  }

  /** Call every frame before rendering */
  follow(position: Vector3) {
    const count = this.countLamps()
    if (count === 0) {
      this.rest()
      return
    }
    this.unused = 0
    this.maps ??= new LampMaps({ renderer: this.renderer, scene: this.scene, lamps: this.lamps })
    this.choose({ position, count })
    this.turnOver(position)
    this.drawNext({ position, maps: this.maps })
  }

  private get isOff() {
    return this.step === 'off' || !this.isShown
  }

  private countLamps() {
    if (this.environment.uniforms.lamps.value <= 0 || !this.renderer.shadowMap.enabled || this.isOff) return 0
    return this.step === 'near' ? config.lampShadows.near : config.lampShadows.all
  }

  /** Lets go of all lamps at once, and of the memory a little later */
  private rest() {
    if (!this.maps) return
    for (const slot of this.slots) if (slot.lamp >= 0) this.release(slot)
    this.wanted = { small: [], large: [] }
    this.chosenAt.x = Infinity
    this.unused++
    if (this.unused < patience && !this.isOff) return
    this.maps.dispose()
    this.maps = undefined
  }

  /** The lamps that matter most here: near ones, and strong ones from further away. The view does not count, since turning the head must not cost shadows */
  private choose({ position, count }: { position: Vector3; count: number }) {
    if (this.chosenAt.distanceTo(position) < stride && this.chosenStep === this.step) return
    this.chosenAt.copy(position)
    this.chosenStep = this.step
    const small = this.pickNearest({ among: Array.from({ length: this.lamps.count }, (_, lamp) => lamp), isLarge: false, position, count })
    this.wanted = { small, large: this.pickNearest({ among: small, isLarge: true, position, count: config.lampShadows.sharp }) }
  }

  /** Those that have such a map already come first, so that none changes to and fro */
  private pickNearest({ among, isLarge, position, count }: { among: number[]; isLarge: boolean; position: Vector3; count: number }) {
    const held = this.findHeld(isLarge)
    return among
      .map((lamp) => ({ lamp, rank: this.lamps.distanceTo({ lamp, position }) - this.lamps.radiusOf(lamp) / 2 - (held.has(lamp) ? loyalty : 0) }))
      .sort((a, b) => a.rank - b.rank)
      .slice(0, count)
      .map(({ lamp }) => lamp)
  }

  private findHeld(isLarge: boolean) {
    return new Set(this.slots.filter((slot) => slot.isLarge === isLarge).map(({ lamp }) => lamp))
  }

  /** Fades maps in and out and hands free ones to the nearest lamps without any */
  private turnOver(position: Vector3) {
    const [heldSmall, heldLarge] = [this.findHeld(false), this.findHeld(true)]
    const missing = { small: this.wanted.small.filter((lamp) => !heldSmall.has(lamp)), large: this.wanted.large.filter((lamp) => !heldLarge.has(lamp)) }
    for (const slot of this.slots) {
      const size = slot.isLarge ? 'large' : 'small'
      if (slot.lamp < 0) {
        const lamp = missing[size].shift()
        if (lamp !== undefined) Object.assign(slot, { lamp, drawn: 0, stale: 0, fade: 0, from: this.lamps.distanceTo({ lamp, position }) })
        continue
      }
      const isWanted = this.wanted[size].includes(slot.lamp)
      const aim = isWanted && slot.drawn === lampFaces.length ? 1 : 0
      if (slot.fade !== aim) {
        slot.fade = aim > slot.fade ? Math.min(slot.fade + fadeStep, 1) : Math.max(slot.fade - fadeStep, 0)
        this.show(slot.lamp)
      }
      if (!isWanted && slot.fade === 0) this.release(slot)
    }
  }

  /** One face per frame: first of maps that are still empty, then of those that are out of date */
  private drawNext({ position, maps }: { position: Vector3; maps: LampMaps }) {
    const held = this.slots.filter(({ lamp }) => lamp >= 0).map((slot) => ({ slot, distance: this.lamps.distanceTo({ lamp: slot.lamp, position }) }))
    for (const { slot, distance } of held) {
      if (slot.stale > 0 || slot.drawn < lampFaces.length || slot.from < coarse.from || distance > coarse.to) continue
      slot.stale = lampFaces.length
      slot.from = 0
    }
    const inTurn = held.map(({ slot, distance }) => ({ slot, turn: distance + (slot.isLarge ? patienceForSharp : 0) })).sort((a, b) => a.turn - b.turn)
    const fresh = inTurn.find(({ slot }) => slot.drawn < lampFaces.length)?.slot
    if (fresh) {
      maps.draw({ ...fresh, face: fresh.drawn })
      fresh.drawn++
      return
    }
    const old = inTurn.find(({ slot }) => slot.stale > 0)?.slot
    if (!old) return
    old.stale--
    maps.draw({ ...old, face: old.stale })
  }

  private release(slot: Slot) {
    const { lamp } = slot
    Object.assign(slot, { lamp: -1, drawn: 0, stale: 0, fade: 0 })
    this.show(lamp)
  }

  private show(lamp: number) {
    const [small, large] = [false, true].map((isLarge) => this.slots.find((slot) => slot.lamp === lamp && slot.isLarge === isLarge && slot.fade > 0))
    this.lamps.showShadow({ lamp, small: small?.number ?? -1, large: large?.number ?? -1, share: large?.fade ?? 0, fade: small?.fade ?? 0 })
  }
}

function createSlots() {
  const { all, sharp } = config.lampShadows
  return [false, true].flatMap((isLarge) => Array.from({ length: isLarge ? sharp : all }, (_, number): Slot => ({ number, isLarge, lamp: -1, drawn: 0, stale: 0, fade: 0, from: 0 })))
}
