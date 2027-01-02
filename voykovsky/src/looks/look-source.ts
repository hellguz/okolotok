import type { Node, Texture } from 'three/webgpu'

/** What every look is made from; all colours are screen values */
export interface LookSource {
  /** The finished picture at a place of the screen */
  picture: (at: Node<'vec2'>) => Node<'vec3'>
  palette: Texture
  /** 0 close by, rising with the distance to 1 for the sky */
  far: () => Node<'float'>
  /** From the eye through the drawn pixel, in the world */
  direction: () => Node<'vec3'>
  uniforms: {
    amount: Node<'float'>
    /** Pixels for patterns, already multiplied by the pixels per point */
    size: Node<'float'>
    strength: Node<'float'>
    /** 0 by day, 1 at night */
    night: Node<'float'>
    /** Pixels by which the middle of the picture has moved by turning */
    turned: Node<'vec2'>
  }
}
