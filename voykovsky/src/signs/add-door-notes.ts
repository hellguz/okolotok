import { findWord } from '../place/find-word'
import { scatter } from '../world/scatter'
import type { ShopFront, SignWall } from '../world/sign-wall'
import { addArt } from './add-art'
import { Plane } from './plane'
import type { Shape, WallSign } from './sign-data'
import type { SignKit } from './sign-kit'

const paper = '#f2efe6'
const ink = '#24272b'
/** What hangs in shop windows is a guess: no photo is sharp enough to read it */
const posters: Shape[][] = [
  [['r', 0, 0, 1, 1, '#c8302c', '#a61f24'], ['t', findWord('АКЦИЯ'), 0.5, 0.62, 0.16, '#ffffff', 'mont', 'c', 0.86], ['c', 0.5, 0.33, 0.17, '#f6d23a']],
  [['r', 0, 0, 1, 1, '#f3d34a'], ['t', findWord('СКИДКА'), 0.5, 0.66, 0.15, '#b3211f', 'mont', 'c', 0.86], ['lines', 0.15, 0.14, 0.85, 0.5, 5, '#8a6a1c']],
  [['r', 0, 0, 1, 1, '#2d5c4c', '#3f7a62'], ['c', 0.5, 0.42, 0.22, '#e8dfc8'], ['c', 0.5, 0.42, 0.16, '#5a3522'], ['t', findWord('КОФЕ'), 0.5, 0.78, 0.12, paper, 'round', 'c', 0.8]],
  [['r', 0, 0, 1, 1, paper], ['r', 0, 0.45, 1, 1, '#3f6ea8', '#7ba3cf'], ['lines', 0.1, 0.1, 0.9, 0.38, 6, '#8d9094']],
  [['r', 0, 0, 1, 1, '#e9e3da'], ['t', findWord('НОВИНКА'), 0.5, 0.78, 0.1, ink, 'narrow', 'c', 0.86], ['c', 0.42, 0.4, 0.2, '#c77b8f'], ['c', 0.62, 0.34, 0.14, '#7d9a6b']],
]
const reach = 7

/** Opening hours on the door glass, an open sign and, unless the data brings its own, a few posters behind the panes */
export function addDoorNotes({ kit, wall, signs, seed, hasPosters }: { kit: SignKit; wall: SignWall; signs: WallSign[]; seed: number; hasPosters: boolean }) {
  wall.fronts.forEach((front, i) => {
    const own = scatter(seed, i)
    if (front.isDoor) addHours({ kit, wall, front, sign: findSign({ wall, signs, front }), seed: own })
    else if (hasPosters && own < 0.17) addPoster({ kit, wall, front, seed: own / 0.17 })
  })
}

function findSign({ wall, signs, front }: { wall: SignWall; signs: WallSign[]; front: ShopFront }) {
  const middle = (front.u0 + front.u1) / 2
  const away = ({ at }: WallSign) => Math.abs(wall.face.length - at - middle)
  return signs.filter((sign) => sign.hours && away(sign) < reach).sort((a, b) => away(a) - away(b)).at(0)
}

function addHours({ kit, wall: { face }, front, sign, seed }: { kit: SignKit; wall: SignWall; front: ShopFront; sign: WallSign | undefined; seed: number }) {
  if (!sign?.hours) return
  const [from, to, days] = sign.hours
  const isAlways = to - from >= 24 || from === to
  const art: Shape[] = [['r', 0, 0, 1, 1, seed < 0.5 ? paper : '#26436e'], ['t', findWord('часы работы'), 0.5, 0.76, 0.09, seed < 0.5 ? ink : paper, 'sans', 'c', 0.84],
    ['t', isAlways ? '24' : `${toClock(from)}-${toClock(to)}`, 0.5, 0.42, 0.18, seed < 0.5 ? ink : paper, 'sans', 'c', 0.84],
    ['t', findWord(isAlways ? 'КРУГЛОСУТОЧНО' : days === 7 ? 'ЕЖЕДНЕВНО' : 'пн-пт'), 0.5, 0.16, 0.09, seed < 0.5 ? ink : paper, 'sans', 'c', 0.84]]
  const middle = (front.u0 + front.u1) / 2
  const size: [number, number] = [0.26, 0.24]
  addArt({ kit, plane: new Plane({ origin: face.point(middle - 0.32, front.low + 1.55, front.glass + 0.02), right: face.right }), art, size, glow: 0 })
  if (seed < 0.45) addArt({ kit, plane: new Plane({ origin: face.point(middle - 0.3, front.low + 1.28, front.glass + 0.02), right: face.right }), art: [['r', 0, 0, 1, 1, '#2f7d4a'], ['t', findWord('ОТКРЫТО'), 0.5, 0.32, 0.4, '#ffffff', 'sans', 'c', 0.86]], size: [0.28, 0.1], glow: 0 })
}

function addPoster({ kit, wall: { face }, front, seed }: { kit: SignKit; wall: SignWall; front: ShopFront; seed: number }) {
  const [wide, tall] = [front.u1 - front.u0, front.high - front.low]
  if (wide < 1 || tall < 1.3) return
  const h = Math.min(0.85, tall - 0.4)
  const w = h * 0.7
  const u = front.u0 + w / 2 + 0.12 + scatter(seed, 2) * (wide - w - 0.24)
  addArt({ kit, plane: new Plane({ origin: face.point(u, front.low + h / 2 + 0.15 + scatter(seed, 5) * 0.2, front.glass + 0.02), right: face.right }), art: posters[Math.floor(seed * posters.length)], size: [w, h], glow: 0 })
}

function toClock(hour: number) {
  const whole = Math.floor(hour)
  return `${whole % 24}:${String(Math.round((hour - whole) * 60)).padStart(2, '0')}`
}
