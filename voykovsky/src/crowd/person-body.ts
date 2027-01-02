import type { BufferGeometry, Texture } from 'three/webgpu'

/** One kind of person: the rest places of its 28 joints and its mesh levels, the finest first. Shapes have position, normal, uv, skinIndex, skinWeight and part (0 keeps its colour, 1 coat, 2 trousers, 3 skin, 4 hat and knitted things, 5 hair) */
export interface PersonBody {
  /** Metres from sole to crown in the rest pose */
  height: number
  /** x, y, z of every joint */
  joints: Float32Array
  /** From the ankle joint, in metres of the rest pose: height above the sole, and ways back to the heel and ahead to the ball and the tip */
  foot: { height: number; heel: number; ball: number; tip: number }
  levels: BufferGeometry[]
}

/** Pictures that all bodies share: colour with the share of the person's own colours in its alpha (0 is cut out, 0.5 none, 1 all), and relief with x and y of the normal and roughness */
export interface PeopleAtlas { colour: Texture; relief: Texture }
