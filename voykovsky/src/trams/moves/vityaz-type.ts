import { addVityazSign } from '../add-vityaz-sign'
import { createVityaz } from '../create-vityaz'
import type { TramKit } from '../tram-kit'
import { TramParts } from '../tram-parts'
import { listVityazBones } from '../vityaz-bones'
import { vityazShape } from '../vityaz-shape'
import type { TramType } from './tram-type'

const { length, joint, bogie, wheelbase, wheelRadius, doors, floor, pantograph } = vityazShape
const half = wheelbase / 2

/** The 71-931M: its middle part sits on one bogie, the outer parts hang on it and rest on a bogie each */
export const vityazType: TramType = {
  length,
  width: 2.5,
  wheelRadius,
  bodies: [
    { bone: 'middle', from: -joint, to: joint, rests: [half, -half] },
    { bone: 'front', from: joint, to: length / 2, hangs: { on: 0, at: joint, rest: bogie } },
    { bone: 'rear', from: -length / 2, to: -joint, hangs: { on: 0, at: -joint, rest: -bogie } },
  ],
  bogies: [bogie, 0, -bogie].map((at, i) => ({ bone: `bogie${i}`, at, axles: [{ bone: `axle${i}a`, at: half }, { bone: `axle${i}b`, at: -half }] })),
  bow: { body: 1, at: pantograph.base + pantograph.lower - pantograph.upper },
  lamps: { front: { at: 13.73, y: 0.9, gap: 0.8 }, tail: { at: -13.73, y: 0.9 }, tone: 'cool' },
  doors: [1, -1].flatMap((end) => doors.map(({ at, half: reach }) => ({ at: end * at, width: reach * 2 }))),
  treads: [{ to: 1.25, height: floor }],
  near: 45,
  build: (glyphs) => createVityaz({ glyphs }),
  buildSign: ({ glyphs, sign }) => {
    const kit: TramKit = { parts: new TramParts(), glass: new TramParts(), bones: new Map(listVityazBones().map(({ name }, i) => [name, i])), glyphs, isNear: true }
    addVityazSign({ kit, sign })
    return kit.parts.build()
  },
}
