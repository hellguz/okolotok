import { Euler, Quaternion } from 'three/webgpu'
import { boneCount, boneNames, type BoneName } from './bones'

/** Pictures of a clip over two steps, or over two breaths of somebody who stands */
export const clipFrames = 32
export const clipNames = ['walk', 'hurry', 'careful', 'deep', 'old', 'stand', 'sit'] as const
export type ClipName = (typeof clipNames)[number]

/** Turns of a bone about x (forward), y (to the left) and z (the left side up), in radians */
type Turn = [number, number, number]
type Pose = Partial<Record<BoneName, Turn>> & { shift: Turn }

interface Gait {
  /** Swing of the arms, how far they hang from the body, and bend of the elbows */
  swing: number
  spread: number
  elbow: number
  /** Turn of the hips and against it of the chest, drop of the hip on the free side, way of the hips over the foot that stands (metres) */
  twist: number
  drop: number
  sway: number
  lean: number
  neck: number
}

/** Half the angle between arm and body of the rest pose that has to go before arms hang */
const restSpread = 0.49
const gaits: Record<Exclude<ClipName, 'stand' | 'sit'>, Gait> = {
  walk: { swing: 0.36, spread: 0.13, elbow: 0.25, twist: 0.09, drop: 0.05, sway: 0.02, lean: 0.03, neck: -0.05 },
  hurry: { swing: 0.5, spread: 0.12, elbow: 0.75, twist: 0.12, drop: 0.05, sway: 0.016, lean: 0.12, neck: 0.12 },
  careful: { swing: 0.1, spread: 0.52, elbow: 0.6, twist: 0.03, drop: 0.015, sway: 0.035, lean: 0.12, neck: 0.16 },
  deep: { swing: 0.42, spread: 0.32, elbow: 0.6, twist: 0.12, drop: 0.09, sway: 0.035, lean: 0.15, neck: 0.02 },
  old: { swing: 0.18, spread: 0.1, elbow: 0.4, twist: 0.05, drop: 0.03, sway: 0.03, lean: 0.05, neck: -0.05 },
}

/** Walks made in code: turns of the bones from the rest pose as quaternions, and the shift of the hips in the place after the last bone. The legs only matter for people far away, since feet are placed exactly afterwards */
export function createClips() {
  const row = (boneCount + 1) * 4
  const clips = new Float32Array(clipNames.length * clipFrames * row)
  clipNames.forEach((name, clip) => {
    for (let frame = 0; frame < clipFrames; frame++) writePose({ pose: findPose({ name, phase: frame / clipFrames }), into: clips, at: (clip * clipFrames + frame) * row })
  })
  return clips
}

function findPose({ name, phase }: { name: ClipName; phase: number }): Pose {
  if (name === 'stand') return stand(phase)
  if (name === 'sit') return sit(phase)
  return walk({ gait: gaits[name], phase })
}

/** The left heel lands at phase 0 with the left arm behind */
function walk({ gait: { swing, spread, elbow, twist, drop, sway, lean, neck }, phase }: { gait: Gait; phase: number }): Pose {
  const angle = phase * Math.PI * 2
  const [ahead, over] = [Math.cos(angle), Math.sin(angle)]
  // the arm comes a little later than the leg
  const late = Math.cos(angle - 0.25)
  return {
    shift: [over * sway, 0, 0],
    hips: [lean * 0.3, -ahead * twist, over * drop],
    spine: [lean * 0.35, ahead * twist * 0.9, -over * drop * 0.7],
    chest: [lean * 0.35 + Math.cos(angle * 2) * 0.012, ahead * twist * 0.9, -over * drop * 0.5],
    neck: [neck * 0.5 - lean * 0.45, -ahead * twist * 0.4, over * drop * 0.1],
    head: [neck * 0.5 - lean * 0.35, -ahead * twist * 0.4, over * drop * 0.1],
    clavicleLeft: [0, late * 0.04, 0],
    clavicleRight: [0, late * 0.04, 0],
    ...arms({ left: (0.15 + late) * swing, right: (0.15 - late) * swing, spread, elbow, flex: swing * 0.5 }),
  }
}

/** Forward and backward turns of both arms, positive ones go back */
function arms({ left, right, spread, elbow, flex }: { left: number; right: number; spread: number; elbow: number; flex: number }): Partial<Record<BoneName, Turn>> {
  const [leftFlex, rightFlex] = [left, right].map((turn) => -elbow + Math.min(turn, 0) * flex * 2 + Math.max(turn, 0) * flex)
  return {
    upperArmLeft: [left + 0.05, 0, spread - restSpread],
    upperArmRight: [right + 0.05, 0, restSpread - spread],
    forearmLeft: [leftFlex, 0, 0.06],
    forearmRight: [rightFlex, 0, -0.06],
    fingersLeft: [-0.25, 0, -0.2],
    fingersRight: [-0.25, 0, 0.2],
  }
}

/** Two breaths, while the weight goes from one leg to the other and back and rests on each for a while */
function stand(phase: number): Pose {
  const breath = Math.sin(phase * Math.PI * 4)
  const weight = Math.tanh(Math.sin(phase * Math.PI * 2) * 2.5)
  return {
    shift: [weight * 0.035, 0, 0],
    hips: [0, weight * 0.03, weight * 0.045],
    spine: [0.01, -weight * 0.02, -weight * 0.04],
    chest: [0.01 + breath * 0.008, 0, -weight * 0.015],
    head: [0.02, weight * 0.05, weight * 0.01],
    ...arms({ left: -0.05, right: -0.02, spread: 0.12, elbow: 0.2, flex: 0 }),
  }
}

function sit(phase: number): Pose {
  const breath = Math.sin(phase * Math.PI * 4)
  return {
    shift: [0, 0, 0],
    hips: [-0.1, 0, 0],
    spine: [0.08, 0, 0],
    chest: [0.08 + breath * 0.01, 0, 0],
    head: [0.04, breath * 0.08, 0],
    ...arms({ left: -0.42, right: -0.42, spread: 0.12, elbow: 0.85, flex: 0 }),
  }
}

function writePose({ pose, into, at }: { pose: Pose; into: Float32Array; at: number }) {
  const [euler, turn] = [new Euler(), new Quaternion()]
  boneNames.forEach((name, bone) => {
    turn.setFromEuler(euler.set(...(pose[name] ?? [0, 0, 0]), 'YZX'))
    into.set([turn.x, turn.y, turn.z, turn.w], at + bone * 4)
  })
  into.set([...pose.shift, 0], at + boneCount * 4)
}
