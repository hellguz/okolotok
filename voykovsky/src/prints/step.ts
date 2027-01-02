/** One planted sole. Another kind of trace, such as a piece of a wheel track, would get its own entry in kinds and its own shape in create-stamp-material.ts */
export interface Step {
  /** Middle of the sole in metres on the map */
  x: number
  z: number
  /** The toes point to (sin, cos) of it in x and z, as rotation.y of the models */
  yaw: number
  /** Metres from the edge of the heel to the tip */
  length: number
  /** 1 for a left foot, -1 for a right one */
  side: number
  /** Metres that the sole sank into the surface */
  depth: number
  /** Metres that the foot dragged through the snow behind and ahead of its hole */
  drag: number
  /** 0 to 1: water or slush that the sole leaves on dry stones */
  wet: number
}
