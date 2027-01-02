import { peopleSettings } from './people-settings'

/** The visitor of the model: where they stand and look, y at their feet. The app writes it before every update */
export interface Viewer {
  x: number
  y: number
  z: number
  /** Radians clockwise from north, as for people */
  heading: number
  /** Half of the angle of the picture from side to side, radians */
  halfAngle: number
  /** False while flying: then nobody makes way for them */
  isWalking: boolean
  /** Whether nothing big hides a place, if the app can tell; without it everything in the picture counts as seen */
  canSee: ((x: number, y: number, z: number) => boolean) | undefined
}

/** Whether the visitor would notice that somebody appears or vanishes at a place; behind the visitor only what is near, because they may turn round */
export function isSeen(viewer: Viewer, x: number, y: number, z: number) {
  const dx = x - viewer.x
  const dz = z - viewer.z
  const distance = Math.hypot(dx, dz)
  if (distance > peopleSettings.farAway) return false
  if (distance < 15) return true
  const ahead = (dx * Math.sin(viewer.heading) - dz * Math.cos(viewer.heading)) / distance
  if (distance > 30 && ahead < Math.cos(Math.min(viewer.halfAngle + 0.25, Math.PI))) return false
  return viewer.canSee ? viewer.canSee(x, y + 1, z) : true
}
