/** A share of 0 to 1 that belongs to a person by the number that stays with them, another one for every trait */
export function pickShare(look: number, trait: number) {
  const mixed = Math.sin(look * 12.9898 + trait * 78.233) * 43758.5453
  return mixed - Math.floor(mixed)
}
