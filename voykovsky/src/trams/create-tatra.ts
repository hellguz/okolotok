import type { GlyphSet } from '../signs/glyph-set'
import { addDiamondPantograph } from './add-diamond-pantograph'
import { addTatraDoors } from './add-tatra-doors'
import { addTatraEnd } from './add-tatra-end'
import { addTatraInside } from './add-tatra-inside'
import { addTatraRoof } from './add-tatra-roof'
import { addTatraSide } from './add-tatra-side'
import { addTramBogie } from './add-tram-bogie'
import { listTatraBones } from './tatra-bones'
import { tatraLiveries } from './tatra-liveries'
import { tatraShape } from './tatra-shape'
import { TatraShell } from './tatra-shell'
import type { TramModel } from './tram'
import type { TramKit } from './tram-kit'
import { TramParts } from './tram-parts'

interface Options { glyphs: GlyphSet; livery?: keyof typeof tatraLiveries }

const { bogie, wheelbase, wheelRadius, rail, heights, pantograph } = tatraShape
/** Made up in the range that is seen on the photos */
const number = '30484'

/** Model of a single Tatra T3 in two versions, with its middle at 0 and its front towards x. The texts of its line come from add-tatra-sign.ts */
export function createTatra({ glyphs, livery = 'red' }: Options): TramModel {
  const bones = listTatraBones()
  const [near, far] = [true, false].map((isNear) => createShapes({ glyphs, livery, isNear, names: bones.map(({ name }) => name) }))
  const { foot, lower, upper, gap, bow } = pantograph
  return { bones, near, far, arms: { foot, lower, upper, gap, bow } }
}

function createShapes({ glyphs, livery: name, isNear, names }: Required<Options> & { isNear: boolean; names: string[] }) {
  const kit: TramKit = { parts: new TramParts(), glass: new TramParts(), bones: new Map(names.map((name, i) => [name, i])), glyphs, isNear }
  const shells = { front: new TatraShell(1), rear: new TatraShell(-1) }
  const livery = tatraLiveries[name]
  for (const side of [1, -1]) addTatraSide({ kit, shell: shells.front, side, livery, number })
  addTatraDoors({ kit, shell: shells.front, livery })
  addTatraEnd({ kit, shell: shells.front, end: 1, livery, number })
  addTatraEnd({ kit, shell: shells.rear, end: -1, livery, number })
  addTatraRoof({ kit, shells, livery })
  addTatraInside({ kit })
  for (const [index, x] of [bogie, -bogie].entries()) addTramBogie({ kit, index, x, wheelbase, wheelRadius, rail, rim: 'rim' })
  addDiamondPantograph({ kit, base: pantograph.base, foot: pantograph.foot, lower: pantograph.lower, upper: pantograph.upper, gap: pantograph.gap, roof: heights.roof })
  return { painted: kit.parts.build(), glass: kit.glass.build(), triangles: kit.parts.triangles + kit.glass.triangles }
}
