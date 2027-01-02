/** Without zeros at the end */
export function writeNumber(value: number) {
  return String(Math.round(value * 1e4) / 1e4)
}
