import type { GroundState } from './ground-state'

/** Share of clean snow beside roads that gets dirty in a day: in dry frost, more in a thaw, which also lays old grit bare, and more where soil is loose */
const perDay = { frost: 0.1, thaw: 0.35, mud: 0.25 }
/** Metres of new snow that hide two thirds of the dirt below them */
const hiding = 0.02

/** Traffic, boots and melting make lying snow dirty, new snow buries that; fallen is what fell in this part of an hour, snow what lies, in metres */
export function stepGrime({ ground, temperature, snow, fallen, part }: { ground: GroundState['ground']; temperature: number; snow: number; fallen: number; part: number }) {
  if (snow <= 0 && ground.bank <= 0) return 0
  const pace = perDay.frost + (temperature > 0 ? perDay.thaw : 0) + ground.mud * perDay.mud
  const buried = ground.grime * Math.exp(-fallen / hiding)
  return buried + (1 - buried) * (1 - Math.exp((-pace * part) / 24))
}
