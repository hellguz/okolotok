/** With a real minus */
export function writeDegrees(degrees: number) {
  return String(Math.round(degrees)).replace('-', '−')
}
