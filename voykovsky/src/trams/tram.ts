import { Bone, Group, Skeleton, SkinnedMesh, Sphere, Vector3, Vector4, type BufferGeometry } from 'three/webgpu'
import type { createTramMaterials, TramState } from './create-tram-materials'
import type { BoneSpec } from './vityaz-bones'

export interface TramModel { bones: BoneSpec[]; near: TramShapes; far: TramShapes; arms: PantographArms }
/** Heights above the rails and lengths; gap is half the distance between the feet of a pantograph with two halves */
interface PantographArms { foot: number; lower: number; upper: number; bow: number; gap?: number }
interface TramShapes { painted: BufferGeometry; glass: BufferGeometry; triangles: number }

/** Half as long as the door is wide, first out and then along */
const doorTravel = { out: 0.075, turn: 0.18 }

/** One tram in the scene: two meshes on one skeleton. The bones of bodies, bogies, axles, doors and pantograph are set from outside */
export class Tram {
  readonly group = new Group()
  readonly state: TramState = { lamps: new Vector4(0.9, 0.02, 0.35, 0.3), signals: new Vector4(0, 0, 0, 0.55) }
  private readonly bones = new Map<string, Bone>()
  private readonly meshes: { painted: SkinnedMesh; glass: SkinnedMesh }

  constructor(private readonly model: TramModel, materials: ReturnType<typeof createTramMaterials>) {
    const bones = model.bones.map((spec) => this.addBone(spec))
    this.group.updateMatrixWorld(true)
    const skeleton = new Skeleton(bones)
    const { painted, glass } = model.near
    this.meshes = { painted: new SkinnedMesh(painted, materials.painted), glass: new SkinnedMesh(glass, materials.glass) }
    for (const mesh of [this.meshes.painted, this.meshes.glass]) {
      mesh.bind(skeleton, this.group.matrixWorld)
      mesh.userData.tram = this.state
      mesh.receiveShadow = true
      // the bones move the tram, so three cannot know where it is
      mesh.frustumCulled = false
      mesh.boundingSphere = new Sphere(new Vector3(), Infinity)
      this.group.add(mesh)
    }
    this.raisePantograph(5.8)
  }

  find(name: string) {
    const bone = this.bones.get(name)
    if (!bone) throw new Error(`The tram has no bone ${name}`)
    return bone
  }

  /** Version for close up or for further away */
  setNear(isNear: boolean) {
    const { painted, glass } = isNear ? this.model.near : this.model.far
    this.meshes.painted.geometry = painted
    this.meshes.glass.geometry = glass
  }

  /** 0 closed, 1 open: leaves come out a little, then slide along the wall; those of the old tram fold inwards */
  openDoors(share: number) {
    const out = Math.min(share / doorTravel.turn, 1) * doorTravel.out
    const along = Math.max((share - doorTravel.turn) / (1 - doorTravel.turn), 0)
    for (const { name, at, travel = 0, fold = 0 } of this.model.bones) {
      if (fold !== 0) this.find(name).rotation.y = fold * share
      if (travel === 0) continue
      const bone = this.find(name)
      const parent = bone.parent
      if (!parent) throw new Error(`The door ${name} hangs on nothing`)
      bone.position.x = at[0] - this.restOf(name) + travel * along
      bone.position.z = at[2] + out
    }
  }

  /** Lays the bow against a wire at this height above the rails */
  raisePantograph(wire: number) {
    const { foot, lower, upper, bow, gap } = this.model.arms
    if (gap !== undefined) {
      this.raiseBothHalves({ height: Math.min(Math.max(wire - foot - bow, 0.12), (lower + upper) * 0.98), lower, upper, gap })
      return
    }
    const rise = Math.min(Math.max((wire - foot - bow) / (lower + upper), 0), 0.98)
    const angle = Math.asin(rise)
    this.find('armLow').rotation.z = angle
    this.find('armHigh').rotation.z = -2 * angle
    this.find('bow').rotation.z = angle
  }

  /** Diamond: both upper arms meet above the middle between the feet */
  private raiseBothHalves({ height, lower, upper, gap }: { height: number; lower: number; upper: number; gap: number }) {
    const reach = Math.hypot(gap, height)
    const bend = Math.min(Math.max((lower * lower + reach * reach - upper * upper) / (2 * lower * reach), -1), 1)
    const low = Math.atan2(height, -gap) - Math.acos(bend)
    const knee = { x: gap + Math.cos(low) * lower, y: Math.sin(low) * lower }
    const high = Math.atan2(height - knee.y, -knee.x) - Math.PI - low
    for (const [mark, way] of [['', 1], ['Back', -1]] as const) {
      this.find(`armLow${mark}`).rotation.z = way * low
      this.find(`armHigh${mark}`).rotation.z = way * high
    }
    this.find('bow').rotation.z = -low - high
  }

  /** Place of the parent of a bone in the straight tram */
  private restOf(name: string) {
    const spec = this.model.bones.find((bone) => bone.name === name)
    const parent = this.model.bones.find((bone) => bone.name === spec?.parent)
    if (!parent) throw new Error(`The bone ${name} has no parent`)
    return parent.at[0]
  }

  private addBone({ name, parent, at }: BoneSpec) {
    const bone = new Bone()
    bone.name = name
    bone.position.fromArray(at)
    if (parent) {
      const spec = this.model.bones.find((other) => other.name === parent)
      if (!spec) throw new Error(`The bone ${parent} has to come before ${name}`)
      bone.position.sub(new Vector3().fromArray(spec.at))
      this.find(parent).add(bone)
    } else this.group.add(bone)
    this.bones.set(name, bone)
    return bone
  }
}
