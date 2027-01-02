import { MeshStandardNodeMaterial } from 'three/webgpu'
import { attribute, cameraViewMatrix, cos, cross, float, floor, fract, fwidth, mix, mx_noise_float, normalize, normalWorldGeometry, positionWorld, sin, smoothstep, uv, vec3 } from 'three/tsl'

/** Metres between two waves and between two rows of tiles */
const [pitch, row] = [0.19, 0.333]
/** Steepest slope of the waves, and how far their crests reach over the next row, as a share of a row */
const [steepest, scallop] = [0.22, 0.2]

/** Painted sheet steel pressed into rows of scalloped roof tiles, tinted by the vertex colour. It needs u in metres along the eaves and v in metres up the slope */
export function createWaveTileMaterial() {
  const material = new MeshStandardNodeMaterial({ metalness: 0 })
  const turn = uv().x.mul((Math.PI * 2) / pitch)
  const wave = cos(turn)
  // from afar an even tone is left; waves alone would look like corrugated sheet, so they fade with the rows
  const isWaveNear = smoothstep(0.13, 0.05, fwidth(uv().x)).mul(smoothstep(0.34, 0.16, fwidth(uv().y)).mul(0.5).add(0.5)).toVar()
  const isRowNear = smoothstep(0.34, 0.16, fwidth(uv().y)).toVar()
  const rows = uv().y.div(row).add(wave.mul(scallop).mul(isWaveNear)).toVar()
  const place = fract(rows)
  // each row lies in the shade of the lip of the one above it
  const shade = smoothstep(0.45, 0.92, place).mul(0.68)
  const lip = smoothstep(0.16, 0.03, place).mul(0.34)
  const rowTone = mix(float(0.76), lip.sub(shade).add(1), isRowNear)
  const waveTone = mix(float(0.92), wave.mul(0.08).add(0.92), isWaveNear)
  const batch = fract(sin(floor(rows).mul(12.9898)).mul(43.758)).mul(0.06).add(0.97)
  const dust = mx_noise_float(positionWorld.mul(0.6)).mul(0.1).add(1)
  material.colorNode = attribute<'vec3'>('color', 'vec3').mul(rowTone).mul(waveTone).mul(batch).mul(dust)
  material.roughnessNode = float(0.85)
  const along = normalize(cross(vec3(0, 1, 0), normalWorldGeometry))
  material.normalNode = cameraViewMatrix.transformDirection(normalWorldGeometry.add(along.mul(sin(turn).mul(steepest).mul(isWaveNear))).normalize())
  return material
}
