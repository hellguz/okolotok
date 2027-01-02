/** Repeatable value from 0 to 1, different for every index, derived from one random value */
export function scatter(seed: number, index: number) {
  const value = Math.sin(seed * 127.1 + index * 311.7 + 1.3) * 43758.5453
  return value - Math.floor(value)
}
