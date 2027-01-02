import { BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh } from 'three/webgpu'
import { config } from '../config'
import type { PeopleState } from '../people/people-state'
import { createPeopleShadeMaterial } from './create-people-shade-material'
import type { FootPlanner } from './foot-planner'
import type { LevelPicker } from './level-picker'

const patchesEach = 3
/** Metres between the ground and a patch, as below cars */
const lift = 0.015
/** Metres from which on patches fade, and where they end */
const reach = { from: 18, to: 26 }
/** Half length and width in metres and darkness of the patch below a shoe and below the whole body; a shoe reaches forward from its ankle, and higher than up its shade is gone */
const shoe = { long: 0.24, wide: 0.13, dark: 0.6, ahead: 0.06, up: 0.16 }
const whole = { long: 0.5, wide: 0.5, dark: 0.32 }

/** Soft dark patches on the ground or snow below the nearest people, all in one draw */
export class PeopleShade {
  readonly mesh: Mesh
  private geometry = new InstancedBufferGeometry()
  private spots = new InstancedBufferAttribute(new Float32Array(config.movers.mostPeople * patchesEach * 4), 4).setUsage(DynamicDrawUsage)
  private turns = new InstancedBufferAttribute(new Float32Array(config.movers.mostPeople * patchesEach * 4), 4).setUsage(DynamicDrawUsage)
  private count = 0

  constructor() {
    const { geometry } = this
    geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1]), 3))
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3))
    geometry.setIndex([0, 1, 2, 0, 2, 3])
    geometry.setAttribute('spot', this.spots)
    geometry.setAttribute('turn', this.turns)
    geometry.instanceCount = 1
    this.mesh = new Mesh(geometry, createPeopleShadeMaterial())
    this.mesh.name = 'shade of people'
    this.mesh.frustumCulled = false
  }

  /** Call once per picture after the feet are in their places */
  update({ picker, state, feet }: { picker: LevelPicker; state: PeopleState; feet: FootPlanner }) {
    this.count = 0
    for (let i = 0; i < picker.count && this.count < config.movers.mostPeople * patchesEach; i++) {
      const person = picker.chosen[i]
      const away = picker.distance[person]
      if (away > reach.to) break
      if (picker.isFramed[person] === 0) continue
      this.addPerson({ person, share: picker.presence[person] * Math.min((reach.to - away) / (reach.to - reach.from), 1), state, feet })
    }
    this.show()
  }

  hide() {
    this.count = 0
    this.show()
  }

  private show() {
    this.mesh.visible = this.count > 0
    this.geometry.instanceCount = this.count
    this.spots.needsUpdate = this.count > 0
    this.turns.needsUpdate = this.count > 0
  }

  private addPerson({ person, share, state, feet }: { person: number; share: number; state: PeopleState; feet: FootPlanner }) {
    let ground = 0
    for (let foot = person * 2; foot < person * 2 + 2; foot++) {
      const surface = feet.spotY[foot] + feet.sunk[foot]
      ground += surface / 2
      const raised = feet.down[foot] === 1 ? 0 : Math.max(feet.y[foot] - surface - 0.08, 0)
      const [ahead, aside] = [Math.sin(feet.yaw[foot]), Math.cos(feet.yaw[foot])]
      this.write({ x: feet.x[foot] + ahead * shoe.ahead, y: surface, z: feet.z[foot] + aside * shoe.ahead, dark: share * shoe.dark * Math.max(1 - raised / shoe.up, 0), ahead, aside, long: shoe.long, wide: shoe.wide })
    }
    this.write({ x: state.x[person], y: ground, z: state.z[person], dark: share * whole.dark, ahead: 0, aside: 1, long: whole.long, wide: whole.wide })
  }

  private write({ x, y, z, dark, ahead, aside, long, wide }: Record<'x' | 'y' | 'z' | 'dark' | 'ahead' | 'aside' | 'long' | 'wide', number>) {
    this.spots.setXYZW(this.count, x, y + lift, z, dark)
    this.turns.setXYZW(this.count, ahead, aside, long, wide)
    this.count++
  }
}
