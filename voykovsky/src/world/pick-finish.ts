import { Color } from 'three/webgpu'
import type { FacadeJob, Finish } from './facade-job'

/** Oil paint on the lowest courses of the tiled older houses */
const redPaint = new Color('#6e4a40')
const concrete = new Color('#a9a69e')

/** The design of this side first, then other photo notes, otherwise what is usual for the style */
export function pickFinish(job: FacadeJob): Finish {
  const general = pickGeneralFinish(job)
  const { side } = job
  if (!side) return general
  const wall = side.wall ? new Color(side.wall) : general.wall
  return {
    wall,
    skin: side.skin ?? general.skin,
    base: side.base ? new Color(side.base) : side.wall && general.baseLevels === 0 ? wall : general.base,
    baseSkin: side.baseSkin ?? (side.base ? 'plaster' : general.baseSkin),
    baseLevels: side.baseLevels ?? general.baseLevels,
    crown: side.crown ? new Color(side.crown) : side.wall ? wall : general.crown,
    plinth: side.plinth ? new Color(side.plinth) : general.plinth,
    plinthSkin: side.plinthSkin ?? general.plinthSkin,
  }
}

function pickGeneralFinish({ building, style, isStreet, isEnd }: FacadeJob): Finish {
  const { look, finish } = building
  const isStalinist = building.style === 'stalinist'
  const isYard = !isStreet && !!look?.yardWall
  // the long sides of ribbon-window blocks with solid ends are clad in the dark window band
  const isBand = look?.windows === 'ribbon' && look.hasBlankEnds && !isEnd
  const wall = new Color(isBand ? look.band : isYard ? look.yardWall : building.wall)
  const skin = isBand ? 'plaster' : isYard ? 'brick' : finish?.skin ?? (look?.skin || style.wall)
  const seenBase = (isYard && look.yardBase) || look?.base
  // on brick and tile blocks a second colour covers whole levels, elsewhere only the plinth
  const hasBase = !!seenBase && (isStalinist || building.style === 'brick')
  return {
    wall,
    skin,
    base: hasBase ? new Color(seenBase) : wall.clone().lerp(new Color(building.trim), 0.45),
    baseSkin: isStalinist ? 'grooved' : 'plaster',
    baseLevels: hasBase ? look?.baseLevels ?? 1 : isStalinist ? 2 : 0,
    crown: look?.crown ? new Color(look.crown) : wall,
    plinth: look?.plinth ? new Color(look.plinth) : seenBase && !hasBase ? new Color(seenBase) : isStalinist && skin !== 'plaster' ? redPaint : concrete,
    plinthSkin: finish?.plinthSkin ?? 'plaster',
  }
}
