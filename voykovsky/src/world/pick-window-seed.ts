import { MathUtils } from 'three/webgpu'
import { config } from '../config'
import { findTrade } from './find-trade'
import type { SignWall, WindowTrade } from './sign-wall'

/** The glass material shows the wares of the eighth in which the seed lies, in this order */
const trades: WindowTrade[] = ['food', 'wine', 'pharmacy', 'clothes', 'cafe', 'flowers', 'service', 'goods']
/** A printed film covers panes above this value, see the glass material */
const film = 0.93
const tries = 4096

/** Seed that puts the wares of the nearest shop behind a window and lights it until that shop closes; without a known shop the seed stays as it is */
export function pickWindowSeed({ wall, u, seed, isDoor = false }: { wall: SignWall | undefined; u: number; seed: number; isDoor?: boolean }) {
  const nearest = findTrade({ wall, u })
  if (!nearest) return seed
  const eighth = trades.indexOf(nearest.window)
  const closing = findWakefulness(nearest.until)
  const slack = nearest.until >= 24 ? closing * 0.7 : 0.03
  for (let i = 0; i < tries; i++) {
    const wanted = (eighth + 0.04 + 0.92 * ((seed + i * 0.618034) % 1)) / 8
    const wakeful = (wanted * 97.3 + wanted * wanted * 97.3 * 3.7) % 1
    if (isDoor && (wanted * 67.3 + wanted * wanted * 67.3 * 3.7) % 1 > film) continue
    // the window unit squeezes its seed before it stores it
    if (Math.abs(wakeful - closing) < slack) return (wanted - 0.02) / 0.96
  }
  throw new Error('No window seed for this trade')
}

/** Value up to which the glass material keeps the shops lit at an evening hour, half of that at midnight for those that never close */
function findWakefulness(hour: number) {
  const { windows: { bedtime: [from, to], nightOwls }, environment } = config
  const awake = MathUtils.lerp(1, nightOwls, MathUtils.smoothstep(hour, from, to))
  const share = Math.min((environment.litWindows * awake) ** 2 * 8, 0.89)
  return hour >= 24 ? share / 2 : share
}
