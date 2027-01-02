import { cameraPosition, float, positionWorld, smoothstep } from 'three/tsl'

/** Opacity that lets land dissolve into the sky at the horizon; the sky is far brighter, so a small share of it already shows */
export function fadeIntoSky(end = 2600) {
  return float(1).sub(smoothstep(500, end, positionWorld.xz.distance(cameraPosition.xz)).pow(2.2))
}
