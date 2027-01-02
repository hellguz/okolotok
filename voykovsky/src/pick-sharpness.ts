import { MathUtils } from 'three/webgpu'
import { localItems } from './storage/place-items'

/** Share of the shown width and height that is drawn, and whether it follows the speed of the graphics chip */
interface Sharpness { scale: number; isFollowing: boolean }

/** Smallest and largest share in the settings panel, and its steps */
export const sharpnessRange = { from: 0.5, to: 1, step: 0.05 }

const keys = { scale: 'sharpness', isFollowing: 'sharpnessFollowsSpeed' }

/** What was chosen in the settings panel, or every pixel at any speed */
export function readSharpness(): Sharpness {
  const scale = Number(localItems.getItem(keys.scale) ?? sharpnessRange.to)
  return { scale: Number.isFinite(scale) ? MathUtils.clamp(scale, sharpnessRange.from, sharpnessRange.to) : sharpnessRange.to, isFollowing: localItems.getItem(keys.isFollowing) === 'true' }
}

export function keepSharpness({ scale, isFollowing }: Sharpness) {
  localItems.setItem(keys.scale, String(scale))
  localItems.setItem(keys.isFollowing, String(isFollowing))
}
