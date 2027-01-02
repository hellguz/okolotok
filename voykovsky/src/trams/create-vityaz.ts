import type { GlyphSet } from '../signs/glyph-set'
import { addHalfPantograph } from './add-half-pantograph'
import { addTramBellows } from './add-tram-bellows'
import { addTramBogie } from './add-tram-bogie'
import { addVityazInside } from './add-vityaz-inside'
import { addVityazNose } from './add-vityaz-nose'
import { addVityazRoof } from './add-vityaz-roof'
import { addVityazSide } from './add-vityaz-side'
import type { TramModel } from './tram'
import type { TramKit } from './tram-kit'
import { TramParts } from './tram-parts'
import { listVityazBones } from './vityaz-bones'
import { vityazShape } from './vityaz-shape'
import { VityazShell } from './vityaz-shell'

const { bogie, joint, bodyEnd, noseStart, wheelbase, wheelRadius, rail, doors, pantograph, heights } = vityazShape
/** Made up in the range that is seen on the photo of 2023 */
const number = '30607'
const middleEnd = joint - (bodyEnd - joint)

/** Model of the 71-931M Vityaz-M in two versions, straight, with its middle at 0 and its front towards x. The texts of its line come from add-vityaz-sign.ts */
export function createVityaz({ glyphs }: { glyphs: GlyphSet }): TramModel {
  const bones = listVityazBones()
  const [near, far] = [true, false].map((isNear) => createShapes({ glyphs, isNear, names: bones.map(({ name }) => name) }))
  return { bones, near, far, arms: { foot: pantograph.foot, lower: pantograph.lower, upper: pantograph.upper, bow: 0.1 } }
}

function createShapes({ glyphs, isNear, names }: { glyphs: GlyphSet; isNear: boolean; names: string[] }) {
  const kit: TramKit = { parts: new TramParts(), glass: new TramParts(), bones: new Map(names.map((name, i) => [name, i])), glyphs, isNear }
  const shells = { front: new VityazShell(1), rear: new VityazShell(-1) }
  for (const end of [1, -1] as const) {
    const [bone, shell] = end > 0 ? ['front', shells.front] as const : ['rear', shells.rear] as const
    addVityazNose({ kit, shell, end })
    for (const side of [1, -1]) addVityazSide({ kit, shell, side, end, body: { from: bodyEnd, to: noseStart - 0.1, bone }, arch: bogie, hasDoors: side > 0, number })
    const room = [end * bodyEnd, end * (noseStart - 0.05)].sort((a, b) => a - b)
    addVityazInside({ kit, bone, room: { from: room[0], to: room[1] }, arch: end * bogie, end, hasCab: true, doorSpots: doors.map(({ at }) => end * at) })
    const boxes = [{ at: end * 4.4, length: 2.5, width: 1.7, height: 0.3 }]
    if (end < 0) boxes.push({ at: -8.3, length: 2.8, width: 1.7, height: 0.3 })
    addVityazRoof({ kit, bone, from: room[0], to: room[1], boxes })
    addTramBellows({ kit, shell: shells.front, x: end * joint, half: bodyEnd - joint, back: end > 0 ? 'middle' : 'rear', ahead: end > 0 ? 'front' : 'middle' })
  }
  for (const side of [1, -1]) addVityazSide({ kit, shell: shells.front, side, end: 1, body: { from: -middleEnd, to: middleEnd, bone: 'middle' }, arch: 0, hasDoors: false, number })
  addVityazInside({ kit, bone: 'middle', room: { from: -middleEnd, to: middleEnd }, arch: 0, end: 1, hasCab: false, doorSpots: [] })
  addVityazRoof({ kit, bone: 'middle', from: -middleEnd, to: middleEnd, boxes: [{ at: 0, length: 3, width: 1.7, height: 0.3 }] })
  for (const [index, x] of [bogie, 0, -bogie].entries()) addTramBogie({ kit, index, x, wheelbase, wheelRadius, rail })
  addHalfPantograph({ kit, body: 'front', base: pantograph.base, foot: pantograph.foot, lower: pantograph.lower, upper: pantograph.upper, roof: heights.roof })
  return { painted: kit.parts.build(), glass: kit.glass.build(), triangles: kit.parts.triangles + kit.glass.triangles }
}
