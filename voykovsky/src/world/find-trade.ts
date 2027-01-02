import type { SignWall } from './sign-wall'

/** Shop to which a window or door belongs: the one with the nearest sign */
export function findTrade({ wall, u }: { wall: SignWall | undefined; u: number }) {
  return wall?.trades.filter((trade) => Math.abs(trade.u - u) < trade.reach).sort((a, b) => Math.abs(a.u - u) - Math.abs(b.u - u)).at(0)
}
