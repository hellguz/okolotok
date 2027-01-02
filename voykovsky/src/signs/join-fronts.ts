import { findTrade } from '../world/find-trade'
import type { ShopFront, SignWall } from '../world/sign-wall'

/** Windows closer together than this shine as one */
const joint = 1.2

/** Shop windows that shine as one, from u0 to u1 along the wall, and the hour at which they go dark */
export interface Shine { u0: number; u1: number; until: number }

/** Neighbouring windows of shops that close at the same hour */
export function joinFronts(wall: SignWall) {
  const joined: Shine[] = []
  for (const { u0, u1, until } of wall.fronts.flatMap((front) => shineOf({ front, wall })).sort((a, b) => a.u0 - b.u0)) {
    const last = joined.at(-1)
    if (last && last.until === until && u0 - last.u1 < joint) last.u1 = Math.max(last.u1, u1)
    else joined.push({ u0, u1, until })
  }
  return joined
}

function shineOf({ front: { u0, u1, isShut }, wall }: { front: ShopFront; wall: SignWall }): Shine[] {
  const trade = isShut ? undefined : findTrade({ wall, u: (u0 + u1) / 2 })
  return trade ? [{ u0, u1, until: trade.until }] : []
}
