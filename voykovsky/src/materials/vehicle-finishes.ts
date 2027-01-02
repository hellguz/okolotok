import type { Finish } from './paint-sheet'

const plain = { metal: 0, height: 0.5, paint: 0, glass: 0 }

/** Materials of cars and vans; colours are sRGB */
export const vehicleFinishes = {
  paint: { ...plain, colour: '#808080', rough: 0.4, paint: 1 },
  gap: { ...plain, colour: '#060606', rough: 0.9, height: 0.2 },
  /** Pressed in and pressed out sheet metal */
  recess: { ...plain, colour: '#808080', rough: 0.4, height: 0.41, paint: 1 },
  ridge: { ...plain, colour: '#808080', rough: 0.4, height: 0.58, paint: 1 },
  glass: { ...plain, colour: '#0b0d0e', rough: 0.05, height: 0.46, glass: 1 },
  trim: { ...plain, colour: '#0c0c0d', rough: 0.35, height: 0.48 },
  /** Black print along the edge of the glass, as glossy as the glass */
  printed: { ...plain, colour: '#08090a', rough: 0.06, height: 0.47 },
  brightTrim: { ...plain, colour: '#8d9093', rough: 0.25, metal: 0.9 },
  plastic: { ...plain, colour: '#232425', rough: 0.72 },
  plasticDeep: { ...plain, colour: '#141516', rough: 0.8, height: 0.38 },
  black: { ...plain, colour: '#050505', rough: 0.95, height: 0.36 },
  rubber: { ...plain, colour: '#161616', rough: 0.9 },
  rubberMark: { ...plain, colour: '#1f1f1f', rough: 0.8, height: 0.56 },
  chrome: { ...plain, colour: '#c9ccd0', rough: 0.16, metal: 1, height: 0.55 },
  rim: { ...plain, colour: '#8f9296', rough: 0.42, metal: 0.6 },
  steel: { ...plain, colour: '#5b5b5b', rough: 0.5, metal: 0.7 },
  mirror: { ...plain, colour: '#aab4bc', rough: 0.04, metal: 1 },
  plate: { ...plain, colour: '#d9dad8', rough: 0.45, height: 0.52 },
  plateInk: { ...plain, colour: '#101112', rough: 0.45, height: 0.56 },
  housing: { ...plain, colour: '#4a5054', rough: 0.14, metal: 0.6 },
  lampDark: { ...plain, colour: '#15181b', rough: 0.1, metal: 0.1 },
  light: { ...plain, colour: '#e6ecef', rough: 0.1 },
  reflector: { ...plain, colour: '#c3c9ce', rough: 0.14, metal: 0.8 },
  lens: { ...plain, colour: '#dfe6ea', rough: 0.08, metal: 0.2, height: 0.56 },
  amber: { ...plain, colour: '#8f4a12', rough: 0.15 },
  red: { ...plain, colour: '#7a0a0c', rough: 0.1, height: 0.53 },
  redLight: { ...plain, colour: '#a81a18', rough: 0.1, height: 0.55 },
  redDark: { ...plain, colour: '#3c0506', rough: 0.1 },
} satisfies Record<string, Finish>
