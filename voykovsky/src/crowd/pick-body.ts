import { pickShare } from './pick-share'
import { summer, thaw, wardrobes } from './wardrobes'

/** Places of the bodies in the files of scripts/bake-people.py */
const [man, child, oldWoman] = [0, 1, 2]
const [summerMan, summerWoman, summerChild, jacketMan, jacketWoman, jacketChild] = [0, 1, 2, 3, 4, 5].map((place) => wardrobes.warm.first + place)
/** Share of the old people and of the others who are women */
const oldWomen = 0.6
const women = 0.5

/** Number of the body that somebody has, by age, the number that stays with them and the temperature. Some feel the cold more than others. There is no young woman in winter clothes yet; hasWarm and hasCold say what is loaded */
export function pickBody({ look, age, temperature, hasCold, hasWarm }: { look: number; age: number; temperature: number; hasCold: boolean; hasWarm: boolean }) {
  const warmth = pickShare(look, 7)
  const isCold = temperature < thaw.first + warmth * (thaw.last - thaw.first)
  if ((isCold && hasCold) || !hasWarm) return pickWinterBody({ look, age })
  const isSummer = temperature > summer.first + warmth * (summer.last - summer.first)
  if (age === 1 || age === 2) return isSummer ? summerChild : jacketChild
  const isWoman = pickShare(look, 17) < (age === 3 ? oldWomen : women)
  if (isWoman) return isSummer ? summerWoman : jacketWoman
  return isSummer ? summerMan : jacketMan
}

/** Whether the body is that of a woman whose size the ages of the people do not know */
export function isYoungWoman(body: number) {
  return body === summerWoman || body === jacketWoman
}

export function isSummerBody(body: number) {
  return body === summerMan || body === summerWoman || body === summerChild
}

function pickWinterBody({ look, age }: { look: number; age: number }) {
  if (age === 1 || age === 2) return child
  return age === 3 && pickShare(look, 17) < oldWomen ? oldWoman : man
}
