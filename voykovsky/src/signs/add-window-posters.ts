import type { ShopFront, SignWall } from '../world/sign-wall'
import { addArt } from './add-art'
import { Plane } from './plane'
import type { WallSign, WindowPoster } from './sign-data'
import type { SignKit } from './sign-kit'

/** Metres that stay free beside, below and above a poster */
const margin = 0.12

/** Posters and films that the data names for a shop, one on each of its panes from left to right; a shop with fewer panes shows only the first ones */
export function addWindowPosters({ kit, wall, signs, posters }: { kit: SignKit; wall: SignWall; signs: WallSign[]; posters: Record<string, WindowPoster> }) {
  const panes = wall.fronts.filter(({ isDoor, isShut }) => !isDoor && !isShut).sort((a, b) => a.u0 - b.u0)
  for (const sign of signs) {
    if (!sign.posters) continue
    const own = panes.filter((pane) => findNearest({ wall, signs, pane }) === sign)
    own.slice(0, sign.posters.length).forEach((pane, i) => addPoster({ kit, wall, pane, poster: findPoster({ posters, name: sign.posters?.[i] }) }))
  }
}

function findPoster({ posters, name = '' }: { posters: Record<string, WindowPoster>; name?: string }) {
  const poster = posters[name]
  if (!poster) throw new Error(`There is no window poster ${name}`)
  return poster
}

function findNearest({ wall, signs, pane: { u0, u1 } }: { wall: SignWall; signs: WallSign[]; pane: ShopFront }) {
  const away = ({ at }: WallSign) => Math.abs(wall.face.length - at - (u0 + u1) / 2)
  return signs.filter((sign) => sign.window && away(sign) < (sign.windowReach ?? 5)).sort((a, b) => away(a) - away(b)).at(0)
}

function addPoster({ kit, wall: { face }, pane: { u0, u1, low, high, glass }, poster: { size: [w, h], at, art } }: { kit: SignKit; wall: SignWall; pane: ShopFront; poster: WindowPoster }) {
  const share = Math.min((u1 - u0 - margin * 2) / w, (high - low - margin * 2) / h, 1)
  if (share < 0.35) return
  const [wide, tall] = [w * share, h * share]
  const u = at === 'left' ? u0 + margin + wide / 2 : at === 'right' ? u1 - margin - wide / 2 : (u0 + u1) / 2
  const y = at === 'foot' ? low + margin + tall / 2 : at === 'top' ? high - margin - tall / 2 : Math.min(low + margin + 0.25 + tall / 2, high - margin - tall / 2)
  addArt({ kit, plane: new Plane({ origin: face.point(u, y, glass + 0.02), right: face.right }), art, size: [wide, tall], glow: 0 })
}
