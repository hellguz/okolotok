import type { StandingFloors } from '../trams/moves/people-around'

/** Bodies of standing trams that find room, and numbers for each */
const mostFloors = 64
const numbersPerFloor = 5

/** Floors and door steps of the trams that stand at stops, so that shoes step up into them. Makes no garbage */
export class TramFloors implements StandingFloors {
  private count = 0
  /** x, height of the rails, z, direction of the front and half length of every body */
  private places = new Float32Array(mostFloors * numbersPerFloor)
  private treads: Parameters<StandingFloors['add']>[0]['treads'][] = []

  clear() {
    this.count = 0
  }

  add({ x, y, z, yaw, half, treads }: Parameters<StandingFloors['add']>[0]) {
    if (this.count === mostFloors) throw new Error('The list of floors is too short for the trams')
    this.places.set([x, y, z, yaw, half], this.count * numbersPerFloor)
    this.treads[this.count] = treads
    this.count++
  }

  /** Metres above zero of the floor or step at a place, -Infinity outside of trams */
  heightAt(x: number, z: number) {
    const { places } = this
    for (let i = 0; i < this.count; i++) {
      const at = i * numbersPerFloor
      const dx = x - places[at]
      const dz = z - places[at + 2]
      const half = places[at + 4]
      if (Math.abs(dx) > half + 2 || Math.abs(dz) > half + 2) continue
      const cos = Math.cos(places[at + 3])
      const sin = Math.sin(places[at + 3])
      if (Math.abs(dx * cos - dz * sin) > half) continue
      const right = dx * sin + dz * cos
      const treads = this.treads[i]
      if (right < -treads[treads.length - 1].to) continue
      for (let step = 0; step < treads.length; step++) if (right <= treads[step].to) return places[at + 1] + treads[step].height
    }
    return -Infinity
  }
}
