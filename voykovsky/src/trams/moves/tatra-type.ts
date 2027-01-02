import { addTatraSign } from '../add-tatra-sign'
import { createTatra } from '../create-tatra'
import { listTatraBones } from '../tatra-bones'
import { tatraShape } from '../tatra-shape'
import type { TramKit } from '../tram-kit'
import { TramParts } from '../tram-parts'
import type { TramType } from './tram-type'

const { bogie, wheelbase, wheelRadius, doors, floor, heights, pantograph } = tatraShape
const half = wheelbase / 2

/** The Tatra T3: one body on two bogies */
export const tatraType: TramType = {
  length: 14,
  width: 2.5,
  wheelRadius,
  bodies: [{ bone: 'body', from: -7, to: 7, rests: [bogie, -bogie] }],
  bogies: [bogie, -bogie].map((at, i) => ({ bone: `bogie${i}`, at, axles: [{ bone: `axle${i}a`, at: half }, { bone: `axle${i}b`, at: -half }] })),
  bow: { body: 0, at: pantograph.base },
  lamps: { front: { at: 6.95, y: 1.04, gap: 0.64 }, tail: { at: -6.95, y: 1.1 }, tone: 'warm' },
  doors: doors.map(({ from, to }) => ({ at: (from + to) / 2, width: to - from })),
  // the steps that add-tatra-doors.ts builds
  treads: [{ to: 0.72, height: floor }, { to: 0.95, height: 0.64 }, { to: 1.24, height: heights.doorLow }],
  near: 45,
  build: (glyphs) => createTatra({ glyphs }),
  buildSign: ({ glyphs, sign }) => {
    const kit: TramKit = { parts: new TramParts(), glass: new TramParts(), bones: new Map(listTatraBones().map(({ name }, i) => [name, i])), glyphs, isNear: true }
    addTatraSign({ kit, sign })
    return kit.parts.build()
  },
}
