/** Where the numbers of one drawn car lie in the list that goes to the graphics chip */
export const carNumbers = {
  /** x, y, z and turn about the upright axis, in this picture and in the one before */
  place: 0,
  before: 4,
  /** Slope of the ground along and across the car, and how far the springs let the body pitch and roll, in radians */
  lean: 8,
  /** Turn of the wheels about their axles and of the front ones to the side, now and in the picture before */
  wheels: 12,
  /** Red, green, blue */
  paint: 16,
  /** Metallic share, dirt, turn about the upright axis, random number */
  finish: 20,
  /** 0 to 1 and more: head lamps, rear lamps, left and right indicator */
  lamps: 24,
  /** Share of the wheel picture that is blurred, and snow left on the roof */
  look: 28,
}

/** Numbers per car */
export const carStride = 32
