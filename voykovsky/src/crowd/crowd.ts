import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, type BufferGeometry, type ComputeNode, type NodeMaterial, type UniformNode, type WebGPURenderer } from 'three/webgpu'
import { config } from '../config'
import type { Sight } from '../culling/sight'
import type { PeopleState } from '../people/people-state'
import { BodyPlanner } from './body-planner'
import { addRest, createClipTexture } from './create-clip-texture'
import { createClips } from './create-clips'
import { createCrowdMaterial } from './create-crowd-material'
import { createPeopleCasterMaterial } from './create-people-caster-material'
import { createPoseStep } from './create-pose-step'
import { CrowdBuffers, listCount, listLength, listsPerBody, listStart, mostRecords, poseSize, recordSize, recordStart } from './crowd-buffers'
import type { FootGround } from './foot-ground'
import { FootPlanner } from './foot-planner'
import { LevelPicker } from './level-picker'
import type { LoadedWardrobe } from './load-bodies'
import type { PersonBody } from './person-body'
import { isYoungWoman, pickBody } from './pick-body'
import { colourCount, pickLooks } from './pick-looks'
import { pickShare } from './pick-share'
import { wardrobes, type Wardrobe } from './wardrobes'

/** Pictures between two poses of a person at each mesh level */
const rests = [1, 1, 2, 4]
/** Metres in which feet look for good footholds */
const nearFeet = 30
/** List of a body that names the casters of shadows, and the mesh level of their outlines */
const casterList = listsPerBody - 1
const casterLevel = 2
/** Metres that the usual size of a coat changes by for thin and stout people */
const stoutness = { thin: -0.004, range: 0.016 }
/** Size of a woman against that of a grown-up of the simulation */
const womanSize = 0.945
/** Degrees by which the weather has to change before people who are out already change their clothes */
const newWeather = 4
/** Metres in which nobody in clothes for warm weather wears the same as somebody else, and how often other colours are tried */
const twinReach = 12
const tries = 5

/** Draws the people of the simulation: one mesh per body and level for all of them, moved by bones that one pass of the graphics chip makes. Call update() once per picture after the people have moved */
export class Crowd {
  /** All levels of a body, then those of the next, in the order in which they came */
  readonly meshes: Mesh[] = []
  /** Wardrobes that people choose from */
  readonly worn: Wardrobe[] = []
  /** Outlines of the nearest people, one mesh per body, for shadow maps; not in the scene. Set castersWanted to have them filled */
  readonly casters: Mesh[] = []
  castersWanted = 0
  readonly feet: FootPlanner
  readonly buffers: CrowdBuffers
  readonly picker: LevelPicker
  private ground: FootGround
  private renderer: WebGPURenderer
  private state: PeopleState
  /** By their numbers; those of wardrobes that are not here are missing */
  private bodies: PersonBody[] = []
  /** List that each mesh and each caster draws */
  private lists: number[] = []
  private casterLists: number[] = []
  private outline: NodeMaterial
  private rests: ReturnType<typeof createClipTexture>
  private planner: BodyPlanner
  private step: ComputeNode
  private count: UniformNode<'uint', number>
  private numbers: Float32Array
  /** Which of the two poses is the newest, picture in which each person was last drawn, and place and turn then */
  private half: Uint8Array
  private drawnIn: Int32Array
  private before: Float32Array
  private dressed: Int32Array
  /** Temperature that they are dressed for, and metres of their height before they had a body */
  private dressedFor: Float32Array
  private grown: Float32Array
  /** Number of the body of each person */
  private built: Uint8Array
  private colours: Float32Array
  private lengths = new Uint16Array(listCount)
  private picture = 0
  private records = 0

  /** Nobody is drawn before unpack() and wear() */
  constructor({ renderer, state, ground }: { renderer: WebGPURenderer; state: PeopleState; ground: FootGround }) {
    this.renderer = renderer
    this.state = state
    this.buffers = new CrowdBuffers(state.capacity)
    this.numbers = this.buffers.numbers
    this.ground = ground
    this.feet = new FootPlanner({ state, ground })
    this.planner = new BodyPlanner({ state, feet: this.feet })
    this.picker = new LevelPicker(state)
    this.rests = createClipTexture(createClips())
    const { step, count } = createPoseStep({ buffers: this.buffers, ...this.rests })
    this.step = step
    this.count = count
    this.outline = createPeopleCasterMaterial(this.buffers)
    this.half = new Uint8Array(state.capacity)
    this.drawnIn = new Int32Array(state.capacity).fill(-2)
    this.before = new Float32Array(state.capacity * 4)
    this.dressed = new Int32Array(state.capacity).fill(-1)
    this.dressedFor = new Float32Array(state.capacity)
    this.grown = new Float32Array(state.capacity)
    this.built = new Uint8Array(state.capacity)
    this.colours = new Float32Array(state.capacity * colourCount)
  }

  /** People drawn in this picture, for checks */
  get drawn() {
    return this.records
  }

  /** Makes the meshes of a wardrobe, for the scene; nobody wears them before wear() */
  unpack({ wardrobe, bodies, atlas }: LoadedWardrobe) {
    const { meshes, casters, lists, casterLists, rests, planner } = this
    const materials = bodies[0].levels.map((_, level) => createCrowdMaterial({ buffers: this.buffers, atlas, level }))
    const known = meshes.length
    bodies.forEach((body, i) => {
      const number = wardrobe.first + i
      const first = number * listsPerBody
      this.bodies[number] = body
      addRest({ texture: rests.texture, row: rests.bodyRow + number, body })
      planner.meet(number, body)
      const caster = createCrowdMesh({ geometry: body.levels[casterLevel], material: this.outline, list: first + casterList })
      caster.receiveShadow = false
      casters.push(caster)
      casterLists.push(first + casterList)
      meshes.push(...body.levels.map((geometry, level) => createCrowdMesh({ geometry, material: materials[level], list: first + level })))
      lists.push(...body.levels.map((_, level) => first + level))
    })
    return meshes.slice(known)
  }

  /** Prepares beside the page what poses the bodies; otherwise the first picture with people waits for it, and everything else on the graphics chip with it */
  compile() {
    return this.renderer.compileComputeAsync([this.step])
  }

  /** From now on people choose from this wardrobe too; whoever made do with another one changes */
  wear(wardrobe: Wardrobe) {
    this.worn.push(wardrobe)
    this.dressedFor.fill(Infinity)
  }

  update({ seconds, eye, sight, temperature, rain }: { seconds: number; eye: { x: number; y: number; z: number }; sight: Sight; temperature: number; rain: number }) {
    const { picker, lengths, lists, casterLists, worn } = this
    if (worn.length === 0) return
    this.ground.follow(eye)
    this.picture++
    this.records = 0
    lengths.fill(0)
    this.planner.rain = rain
    this.planner.tick(seconds)
    picker.update({ seconds, eye, sight, casters: this.castersWanted })
    for (let i = 0; i < picker.count && this.records < mostRecords; i++) this.addPerson({ person: picker.chosen[i], seconds, temperature })
    this.meshes.forEach((mesh, i) => showCount(mesh, lengths[lists[i]]))
    this.casters.forEach((caster, i) => showCount(caster, lengths[casterLists[i]]))
    if (this.records === 0) return
    this.buffers.send({ records: this.records, bodies: { first: Math.min(...worn.map(({ first }) => first)), end: Math.max(...worn.map(({ first, count }) => first + count)) } })
    this.count.value = this.records
    this.renderer.compute(this.step)
  }

  /** Writes the metres from the ankle of somebody drawn back to the heel and ahead to the tip */
  measureShoe(person: number, into: { heel: number; tip: number }) {
    const { foot, height } = this.bodies[this.built[person]]
    into.heel = (foot.heel * this.state.height[person]) / height
    into.tip = (foot.tip * this.state.height[person]) / height
  }

  /** Nothing is drawn until the next update */
  hide() {
    this.records = 0
    this.picker.count = 0
    for (const mesh of [...this.meshes, ...this.casters]) showCount(mesh, 0)
  }

  dispose() {
    for (const mesh of [...this.meshes, ...this.casters]) mesh.geometry.dispose()
  }

  private addPerson({ person, seconds, temperature }: { person: number; seconds: number; temperature: number }) {
    const { picker, state, feet } = this
    const record = this.records++
    const level = picker.level[person]
    const isChanged = this.dress(person, temperature)
    const isFresh = this.drawnIn[person] !== this.picture - 1 || isChanged || this.hasJumped(person)
    const body = this.built[person]
    const { foot, height } = this.bodies[body]
    const scale = state.height[person] / height
    if (isFresh) feet.place(person, foot, scale)
    else feet.update({ person, shape: foot, scale, seconds, isNear: picker.distance[person] < nearFeet })
    this.planner.plan({ person, body, scale, seconds, isFresh })
    const isPosed = isFresh || (this.picture + person) % rests[Math.min(level, 3)] === 0
    if (isPosed) this.half[person] ^= 1
    this.drawnIn[person] = this.picture
    this.write({ person, record, scale, isFresh, isPosed })
    this.list({ person, record })
  }

  /** Whoever moved farther than legs can go got off a tram */
  private hasJumped(person: number) {
    const { state, before } = this
    return Math.hypot(state.x[person] - before[person * 4], state.z[person] - before[person * 4 + 2]) > 0.8
  }

  /** Gives a body and colours to somebody new, and to everybody when the weather is another one; true if they look different now */
  private dress(person: number, temperature: number) {
    const { state, dressed, dressedFor, grown, worn } = this
    const isNew = dressed[person] !== state.turn[person]
    if (!isNew && Math.abs(dressedFor[person] - temperature) < newWeather) return false
    if (isNew) grown[person] = state.height[person]
    dressed[person] = state.turn[person]
    dressedFor[person] = temperature
    const [look, age, former] = [state.look[person], state.age[person], this.built[person]]
    const body = pickBody({ look, age, temperature, hasCold: worn.includes(wardrobes.cold), hasWarm: worn.includes(wardrobes.warm) })
    if (!isNew && body === former) return false
    this.built[person] = body
    state.height[person] = grown[person] * (isYoungWoman(body) ? womanSize : 1)
    for (let i = 0; i < tries; i++) {
      pickLooks({ look: look + i * 7.3, age, body, temperature, into: this.colours, at: person * colourCount })
      if (body < wardrobes.warm.first || !this.hasTwin(person)) break
    }
    return true
  }

  /** Whether somebody near has the same body with the same coat or shirt */
  private hasTwin(person: number) {
    const { state, built, colours, dressed } = this
    for (let other = 0; other < state.capacity; other++) {
      if (other === person || state.active[other] === 0 || dressed[other] !== state.turn[other] || built[other] !== built[person]) continue
      if (colours[other * colourCount] !== colours[person * colourCount]) continue
      if (Math.hypot(state.x[other] - state.x[person], state.z[other] - state.z[person]) < twinReach) return true
    }
    return false
  }

  private write({ person, record, scale, isFresh, isPosed }: { person: number; record: number; scale: number; isFresh: boolean; isPosed: boolean }) {
    const { state, feet, numbers, before, colours } = this
    const { result } = this.planner
    const body = this.built[person]
    const at = (recordStart + record * recordSize) * 4
    const [x, y, z, yaw] = [state.x[person], state.y[person], state.z[person], Math.PI - state.heading[person]]
    const [now, last] = [person * poseSize * 2 + this.half[person] * poseSize, person * poseSize * 2 + (this.half[person] ^ 1) * poseSize]
    const [b, hue] = [person * 4, person * colourCount]
    if (isFresh) put(before, b, x, y, z, yaw)
    put(numbers, at, x, y, z, yaw)
    put(numbers, at + 4, before[b], before[b + 1], before[b + 2], before[b + 3])
    put(before, b, x, y, z, yaw)
    put(numbers, at + 8, scale, stoutness.thin + pickShare(state.look[person], 16) * stoutness.range, now, isPosed && !isFresh ? last : now)
    put(numbers, at + 12, colours[hue], colours[hue + 1], colours[hue + 2], colours[hue + 3])
    put(numbers, at + 16, result.clipA, result.phaseA, result.clipB, result.phaseB)
    put(numbers, at + 20, result.mix, result.lean, result.bow, result.look)
    // heads grow less than the rest
    const head = 1 + Math.min(Math.max((this.bodies[body].height - state.height[person]) * 0.42, -0.15), 0.15)
    put(numbers, at + 24, result.spread, head, isPosed ? 1 : 0, body)
    put(numbers, at + 28, 0, result.hips - y, 0, colours[hue + 4])
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)]
    for (let side = 0; side < 2; side++) {
      const foot = person * 2 + side
      const [dx, dz] = [feet.x[foot] - x, feet.z[foot] - z]
      const turn = feet.yaw[foot] - yaw
      put(numbers, at + 32 + side * 8, dx * c - dz * s, feet.y[foot] - y, dx * s + dz * c, Math.atan2(Math.sin(turn), Math.cos(turn)))
      put(numbers, at + 36 + side * 8, feet.pitch[foot], feet.toe[foot], 0, 0)
    }
  }

  /** Names the record in the lists of the levels that show it */
  private list({ person, record }: { person: number; record: number }) {
    const { picker } = this
    const first = this.built[person] * listsPerBody
    const [level, former, fade, presence] = [picker.level[person], picker.former[person], picker.fade[person], picker.presence[person]]
    if (picker.isFramed[person] === 1) {
      this.enter(first + level, record, Math.min(former < 0 ? 1 : fade, presence))
      if (former >= 0) this.enter(first + former, record, -Math.max(fade, 0.001))
    }
    if (picker.casts[person] === 1) this.enter(first + casterList, record, 1)
  }

  private enter(list: number, record: number, share: number) {
    if (this.lengths[list] >= listLength) return
    const at = (listStart + list * listLength + this.lengths[list]++) * 4
    this.numbers[at] = record
    this.numbers[at + 1] = share
  }
}

/** The number of people is that of the geometry, because three.js makes a shader anew when that of the mesh changes. Meshes of several bodies share a material and find their own list by the attribute entry */
function createCrowdMesh({ geometry, material, list }: { geometry: BufferGeometry; material: NodeMaterial; list: number }) {
  const shared = new InstancedBufferGeometry()
  shared.setIndex(geometry.index)
  for (const [name, attribute] of Object.entries(geometry.attributes)) shared.setAttribute(name, attribute)
  shared.setAttribute('entry', new InstancedBufferAttribute(Float32Array.from({ length: listLength }, (_, i) => listStart + list * listLength + i), 1))
  shared.instanceCount = 1
  const mesh = new Mesh(shared, material)
  mesh.name = material.name
  mesh.frustumCulled = false
  mesh.matrixAutoUpdate = false
  mesh.receiveShadow = config.people.takesShadows
  mesh.visible = false
  return mesh
}

function showCount(mesh: Mesh, count: number) {
  mesh.visible = count > 0
  if (mesh.geometry instanceof InstancedBufferGeometry) mesh.geometry.instanceCount = count
}

function put(into: Float32Array, at: number, a: number, b: number, c: number, d: number) {
  into[at] = a
  into[at + 1] = b
  into[at + 2] = c
  into[at + 3] = d
}
