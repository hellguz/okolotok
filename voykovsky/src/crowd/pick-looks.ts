import { isSummerBody, isYoungWoman } from './pick-body'
import { pickShare } from './pick-share'
import { wardrobes } from './wardrobes'

/** How many colours a person has */
export const colourCount = 5
/** Colours of clothes and hair as sRGB numbers: mostly dark and muted, as in a Moscow street, lighter in summer. Those of the skin only shift the painted one, 0x888888 leaves it */
const palettes = {
  coats: [0x1d1f24, 0x23262d, 0x2b2d2f, 0x31302c, 0x3a3f45, 0x26303f, 0x44403a, 0x5b5348, 0x6b2f2c, 0x37463a, 0x7a746a, 0x8b8d8c, 0x2f4a63, 0xa39a88],
  shirts: [0xb4b0a6, 0x9aa3aa, 0x2a2c30, 0x4d6076, 0x7c8b74, 0x8f6055, 0xb3a586, 0x3d3f44, 0x8d99a6, 0x6a3a40, 0x46584d],
  children: [0x2f5f8a, 0xa23a3a, 0xc98a2f, 0x3b6e58, 0x8a4f7d, 0x2b2f3a, 0x4e87a0, 0xb8563c],
  trousers: [0x1c1d20, 0x24262b, 0x2a3242, 0x343c4c, 0x3b3a38, 0x4a463f, 0x2b2b2b, 0x56524a],
  lightTrousers: [0x3c4860, 0x5a6478, 0x7a7466, 0x2a2c30, 0x8d8778, 0x3b3f46],
  skin: [0x888888, 0x8d8a87, 0x847f7a, 0x7c736a, 0x8a8480],
  hair: [0x2b211b, 0x3a2c22, 0x57422f, 0x1d1917, 0x7a6243, 0x8e7a5c],
  grey: [0x9a9892, 0xb3b0aa, 0x77746f],
  fading: [0x5f574d, 0x57422f, 0x6e6860, 0x7a6243, 0x3a2c22, 0x84807a, 0x8e7a5c],
  jackets: [0x2b3038, 0x3b4336, 0x4a463c, 0x26303f, 0x5a4a3c, 0x6d6657, 0x39424c, 0x57393a, 0x8a7f6a, 0x1f2023, 0x4c5b68, 0x74786f],
  summerShirts: [0xc4c1b8, 0xb9bfc4, 0x2a2c30, 0x4d6076, 0x7c8b74, 0x8f6055, 0xb3a586, 0x3d3f44, 0x8d99a6, 0x6a3a40, 0x46584d, 0x2f4058, 0xa9a7a1],
  blouses: [0xc9c5bb, 0xb0a29a, 0x9a6f68, 0x6f8597, 0x39424f, 0x8d9a7e, 0xb79a6e, 0x7a4a52, 0x4f6b66, 0xa7adb5, 0x2a2c30, 0xa8857c],
  skirts: [0x2b2e36, 0x3e4a5c, 0x6d6455, 0x8d8778, 0x4a3a3e, 0x55604f, 0x23252a],
  jeans: [0x2c3a52, 0x3d4f6b, 0x55677f, 0x23252b, 0x32363f, 0x6b6353, 0x8a8069, 0x2a3242],
  hats: [0x1f2126, 0x2d2f35, 0x4a4742, 0x6b3434, 0x2f4058, 0x8a8578, 0x3a4a3c],
}

/** Share of the women in a skirt whose blouse has the same colour: a dress */
const dresses = 0.45

/** Colours of coat, trousers, skin, hair and hat of a person, by the number that stays with them; writes colourCount numbers. Whoever has a body for warm weather has a jacket or shirt instead of the coat, and what is under the jacket instead of the hat */
export function pickLooks({ look, age, body, temperature, into, at }: { look: number; age: number; body: number; temperature: number; into: Float32Array; at: number }) {
  if (body >= wardrobes.warm.first) return pickWarmLooks({ look, age, body, into, at })
  const isWarm = temperature + pickShare(look, 5) * 6 - 3 > 16
  const isChild = age === 1 || age === 2
  into[at] = pick(isChild ? palettes.children : isWarm ? palettes.shirts : palettes.coats, look, 1)
  into[at + 1] = pick(isWarm ? palettes.lightTrousers : palettes.trousers, look, 2)
  into[at + 2] = pick(palettes.skin, look, 3)
  into[at + 3] = pick(age === 3 ? palettes.grey : palettes.hair, look, 4)
  into[at + 4] = pick(isChild ? palettes.children : palettes.hats, look, 6)
}

function pickWarmLooks({ look, age, body, into, at }: { look: number; age: number; body: number; into: Float32Array; at: number }) {
  const isSummer = isSummerBody(body)
  const isChild = age === 1 || age === 2
  const shirts = isYoungWoman(body) ? palettes.blouses : palettes.summerShirts
  const hasSkirt = isSummer && isYoungWoman(body)
  into[at] = pick(isChild ? palettes.children : isSummer ? shirts : palettes.jackets, look, 1)
  into[at + 1] = pick(hasSkirt ? palettes.skirts : palettes.jeans, look, 2)
  if (hasSkirt && pickShare(look, 8) < dresses) into[at + 1] = into[at]
  into[at + 2] = pick(palettes.skin, look, 3)
  into[at + 3] = pick(age === 3 ? palettes.fading : palettes.hair, look, 4)
  into[at + 4] = pick(shirts, look, 6)
}

function pick(colours: number[], look: number, trait: number) {
  return colours[Math.floor(pickShare(look, trait) * colours.length)]
}
