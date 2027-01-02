import type { VehicleList } from './street-traffic'

/** Whether a place is under a vehicle or right before one: spare is the metres kept free around it, stopsIn the seconds of its way ahead */
export function isInWay({ vehicles: { count, x, z, heading, halfLength, halfWidth, speed }, east, south, spare, stopsIn }: { vehicles: VehicleList; east: number; south: number; spare: number; stopsIn: number }) {
  for (let i = 0; i < count; i++) {
    const [dx, dz] = [east - x[i], south - z[i]]
    const farthest = halfLength[i] + halfWidth[i] + spare + speed[i] * stopsIn
    if (Math.abs(dx) > farthest || Math.abs(dz) > farthest) continue
    const [wayX, wayZ] = [Math.sin(heading[i]), -Math.cos(heading[i])]
    const along = dx * wayX + dz * wayZ
    const beside = Math.abs(dz * wayX - dx * wayZ)
    if (beside < halfWidth[i] + spare && along > -halfLength[i] - spare && along < halfLength[i] + spare + speed[i] * stopsIn) return true
  }
  return false
}
