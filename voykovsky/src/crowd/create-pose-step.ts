import type { DataTexture, Node } from 'three/webgpu'
import { abs, asin, dot, float, floor, Fn, fract, If, instanceIndex, int, ivec2, max, mix, normalize, sign, sqrt, storage, textureLoad, uint, uniform, vec3, vec4 } from 'three/tsl'
import { boneCount, boneParents, findBone, type BoneName } from './bones'
import { clipFrames } from './create-clips'
import { mostRecords, recordSize, recordStart, type CrowdBuffers } from './crowd-buffers'
import { turnNodes } from './turn-nodes'

const { join, turn, fromTo, aroundX, aroundY, aroundZ } = turnNodes
const sides = [
  { bones: ['thighLeft', 'shinLeft', 'footLeft', 'toeLeft'], record: 8 },
  { bones: ['thighRight', 'shinRight', 'footRight', 'toeRight'], record: 10 },
] satisfies { bones: BoneName[]; record: number }[]

/** Makes the bones of everybody whose record asks for it, in one pass: two clips mixed at their phases, the changes of posture, and legs that reach the places of the feet. count is the number of records */
export function createPoseStep({ buffers, texture, bodyRow }: { buffers: CrowdBuffers; texture: DataTexture; bodyRow: number }) {
  const count = uniform(0, 'uint')
  const people = buffers.peopleNode
  const poses = storage(buffers.poses, 'vec4')
  const step = Fn(() => {
    const record = instanceIndex.mul(recordSize).add(recordStart).toVar()
    const read = (group: number) => people.element(record.add(group)).toVar()
    const state = read(6)
    If(instanceIndex.lessThan(count).and(state.z.greaterThan(0.5)), () => {
      const [size, clip, posture, middle] = [read(2), read(4), read(5), read(7)]
      const first = uint(size.z)
      const rest = (bone: number) => textureLoad(texture, ivec2(bone, int(state.w).add(bodyRow))).xyz.mul(size.x)
      const [from, to] = [readMoment({ texture, clip: clip.x, phase: clip.y }), readMoment({ texture, clip: clip.z, phase: clip.w })]
      const change = createChanges({ posture, spread: state.x })
      const places: Node<'vec3'>[] = []
      const turns: Node<'vec4'>[] = []
      const joints = Array.from({ length: boneCount }, (_, bone) => rest(bone).toVar())
      const write = (bone: number, enlarged: Node<'float'>) => {
        poses.element(first.add(bone * 2)).assign(turns[bone])
        poses.element(first.add(bone * 2 + 1)).assign(vec4(places[bone].sub(turn(turns[bone], joints[bone].mul(enlarged))), enlarged))
      }
      const isLeg = (bone: number) => sides.some(({ bones }) => bones.some((name) => findBone(name) === bone))
      const isHem = (bone: number) => bone >= findBone('hemFront')
      for (let bone = 0; bone < boneCount; bone++) {
        if (isLeg(bone) || isHem(bone)) continue
        const own = normalize(mix(from(bone), to(bone), posture.x)).toVar()
        const extra = change[bone]
        const changed = extra ? normalize(join(extra, own)) : own
        const parent = boneParents[bone]
        if (bone <= 1) {
          turns[bone] = (bone === 0 ? vec4(0, 0, 0, 1) : changed).toVar()
          places[bone] = (bone === 0 ? vec3(0) : middle.xyz.add(mix(from(boneCount), to(boneCount), posture.x).xyz.mul(size.x))).toVar()
        } else {
          turns[bone] = join(turns[parent], changed).toVar()
          places[bone] = places[parent].add(turn(turns[parent], joints[bone].sub(joints[parent]))).toVar()
        }
        write(bone, bone === findBone('head') ? state.y : float(1))
      }
      const thighs = sides.map(({ bones, record: group }) => {
        const [thigh, shin, foot, toe] = bones.map(findBone)
        const [ankle, tilt] = [read(group), read(group + 1)]
        const hips = findBone('hips')
        places[thigh] = places[hips].add(turn(turns[hips], joints[thigh].sub(joints[hips]))).toVar()
        const [upper, lower] = [joints[shin].sub(joints[thigh]).toVar(), joints[foot].sub(joints[shin]).toVar()]
        const [a, b] = [upper.length().toVar(), lower.length().toVar()]
        const way = ankle.xyz.sub(places[thigh]).toVar()
        const reach = way.length().clamp(0.1, a.add(b).mul(0.9998)).toVar()
        const ahead = way.normalize().toVar()
        // the knee points halfway between body and foot
        const facing = aroundY(ankle.w.mul(0.5)).toVar()
        const knee = turn(facing, vec3(0, 0, 1)).toVar()
        const across = normalize(knee.sub(ahead.mul(dot(knee, ahead)))).toVar()
        const along = a.mul(a).add(reach.mul(reach)).sub(b.mul(b)).div(reach.mul(2)).toVar()
        const out = sqrt(max(a.mul(a).sub(along.mul(along)), 0))
        const upperWay = ahead.mul(along).add(across.mul(out)).toVar()
        const lowerWay = ahead.mul(reach).sub(upperWay).toVar()
        places[shin] = places[thigh].add(upperWay).toVar()
        places[foot] = places[thigh].add(ahead.mul(reach)).toVar()
        turns[thigh] = join(fromTo(turn(facing, upper).normalize(), upperWay.normalize()), facing).toVar()
        turns[shin] = join(fromTo(turn(facing, lower).normalize(), lowerWay.normalize()), facing).toVar()
        const heading = aroundY(ankle.w).toVar()
        turns[foot] = join(heading, aroundX(tilt.x)).toVar()
        turns[toe] = join(heading, aroundX(tilt.y)).toVar()
        places[toe] = places[foot].add(turn(turns[foot], joints[toe].sub(joints[foot]))).toVar()
        for (const bone of [thigh, shin, foot, toe]) write(bone, float(1))
        return loosen(asin(upperWay.z.div(a).clamp(-1, 1)))
      })
      // coats give way to the thigh that is farther forward or back, and rise above a high knee
      const [front, back] = [max(thighs[0], thighs[1]).max(0), max(thighs[0].negate(), thighs[1].negate()).max(0)]
      const hems = [front.mul(-1.3), back.mul(1.3), thighs[0].mul(-0.9), thighs[1].mul(-0.9)]
      hems.forEach((angle, i) => {
        const bone = findBone('hemFront') + i
        const hips = findBone('hips')
        turns[bone] = join(turns[hips], aroundX(angle)).toVar()
        places[bone] = places[hips].add(turn(turns[hips], joints[bone].sub(joints[hips]))).toVar()
        write(bone, float(1))
      })
    })
  })().compute(mostRecords, [8])
  return { step, count }
}

/** A coat hangs down until a thigh is so many radians away from it */
function loosen(angle: Node<'float'>) {
  return sign(angle).mul(abs(angle).sub(0.1).max(0)).toVar()
}

/** Turns of one clip between its two nearest moments; the mix is made a turn again later */
function readMoment({ texture, clip, phase }: { texture: DataTexture; clip: Node<'float'>; phase: Node<'float'> }) {
  const place = fract(phase).mul(clipFrames).toVar()
  const first = int(clip.mul(clipFrames))
  const [low, high] = [first.add(int(floor(place))).toVar(), first.add(int(floor(place)).add(1).mod(clipFrames)).toVar()]
  const share = fract(place).toVar()
  return (bone: number) => mix(textureLoad(texture, ivec2(bone, low)), textureLoad(texture, ivec2(bone, high)), share)
}

/** What posture adds to the clips, by bone: posture is (mix of the clips, lean, bowed head, turned head), spread lifts the arms sideways */
function createChanges({ posture, spread }: { posture: Node<'vec4'>; spread: Node<'float'> }) {
  const [lean, bow, look] = [posture.y, posture.z, posture.w]
  const changes: Partial<Record<number, Node<'vec4'>>> = {
    [findBone('spine')]: aroundX(lean.mul(0.55)),
    [findBone('chest')]: aroundX(lean.mul(0.45)),
    [findBone('neck')]: aroundX(bow.mul(0.45).sub(lean.mul(0.4))),
    [findBone('head')]: join(aroundY(look), aroundX(bow.mul(0.55).sub(lean.mul(0.3)))),
    [findBone('upperArmLeft')]: aroundZ(spread),
    [findBone('upperArmRight')]: aroundZ(spread.negate()),
  }
  return changes
}
