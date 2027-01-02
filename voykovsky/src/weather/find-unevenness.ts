/** Uneven share of about 0.3 to 1.5 that changes over half a metre to several metres, the same at the same place */
export function findUnevenness({ x, z }: { x: number; z: number }) {
  const long = Math.sin(x * 0.61 + z * 0.37) * Math.sin(z * 0.53 - x * 0.29)
  const short = Math.sin(x * 2.3 - z * 1.7 + long * 2) * Math.sin(z * 2.9 + x * 1.1)
  const lumps = Math.sin(x * 7.1 + z * 5.3 + short * 3) * Math.sin(z * 8.3 - x * 6.1 + long * 4)
  return 0.9 + long * 0.3 + short * 0.2 + lumps * 0.12
}
