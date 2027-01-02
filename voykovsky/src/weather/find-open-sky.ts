import { MathUtils } from 'three/webgpu'

/** 1 under an open sky, 0 under closed clouds */
export function findOpenSky({ cloudCover, cloudDensity }: { cloudCover: number; cloudDensity: number }) {
  return 1 - MathUtils.smoothstep(cloudCover, 0.5, 0.95) * Math.min(cloudDensity * 3, 1)
}
