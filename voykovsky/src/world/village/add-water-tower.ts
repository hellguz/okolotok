import { Color } from 'three/webgpu'
import type { Spot } from '../street/spot'

const brick = new Color('#8f5440')
const pale = new Color('#a89f90')
const roof = new Color('#6c7072')
const pane = new Color('#20272a')
const steel = new Color('#4b4035')
const [foot, waist, tank] = [4.3, 3.9, 5]
const [shaftTop, tankFoot, tankTop, tip] = [14.5, 16, 21.5, 24]
const sides = 32

/** Round brick water tower beside a station: a tapering shaft, a wider tank on a stepped cornice and a sheet cone */
export function addWaterTower({ spot }: { spot: Spot }) {
  spot.turned({ material: 'wornConcrete', at: [0, 0], profile: [[-0.6, foot + 0.25], [0.8, foot + 0.2], [0.9, foot]], sides, colour: pale })
  spot.round({ material: 'redBrick', profile: [[0.85, foot], [7, (foot + waist) / 2], [shaftTop, waist]], sides, colour: brick })
  const steps = 5
  const cornice = Array.from({ length: steps }, (_, i): [number, number][] => {
    const y = shaftTop + ((tankFoot - shaftTop) * i) / steps
    const radius = waist + ((tank - waist) * (i + 1)) / steps
    return [[y, radius], [y + (tankFoot - shaftTop) / steps, radius]]
  }).flat()
  spot.turned({ material: 'redBrick', at: [0, 0], profile: [[shaftTop - 0.01, waist], ...cornice], sides, colour: brick })
  spot.round({ material: 'redBrick', profile: [[tankFoot, tank], [tankTop, tank]], sides, colour: brick })
  for (const y of [tankFoot + 0.1, tankTop - 0.35]) spot.turned({ material: 'redBrick', at: [0, 0], profile: [[y, tank], [y + 0.02, tank + 0.12], [y + 0.32, tank + 0.12], [y + 0.34, tank]], sides, colour: pale })
  spot.turned({ material: 'roofMetal', at: [0, 0], profile: [[tankTop - 0.08, tank - 0.1], [tankTop, tank + 0.45], [tankTop + 0.08, tank + 0.45], [tip, 0.5], [tip + 0.7, 0.45], [tip + 1.2, 0.01]], sides, colour: roof })
  for (let k = 0; k < 6; k++) addSlit({ spot, turn: (k * Math.PI) / 3 + 0.26, radius: tank, low: 18.2, size: [0.7, 1.4] })
  for (const [turn, low] of [[0, 4.4], [0, 8.2], [0, 11.8], [Math.PI, 6.2], [Math.PI, 10]]) addSlit({ spot, turn, radius: foot - ((foot - waist) * low) / shaftTop, low, size: [0.75, 1.3] })
  spot.box({ material: 'metal', min: [-0.65, 0, foot - 0.3], max: [0.65, 2.35, foot + 0.24], colour: steel })
  for (const [a, b] of [[-0.85, -0.65], [0.65, 0.85]]) spot.box({ material: 'wornConcrete', min: [a, 0, foot - 0.4], max: [b, 2.6, foot + 0.3], colour: pale })
  spot.box({ material: 'wornConcrete', min: [-0.85, 2.35, foot - 0.4], max: [0.85, 2.65, foot + 0.32], colour: pale })
}

/** Narrow window with a sill and a flat brick head */
function addSlit({ spot, turn, radius, low, size: [width, height] }: { spot: Spot; turn: number; radius: number; low: number; size: number[] }) {
  const [s, c] = [Math.sin(turn), Math.cos(turn)]
  const place = ([u, y, w]: number[]): [number, number, number] => [s * (radius + w) + c * u, low + y, c * (radius + w) - s * u]
  const half = width / 2
  const rect = ({ a, b, y0, y1, w }: { a: number; b: number; y0: number; y1: number; w: number }): [[number, number, number], [number, number, number], [number, number, number], [number, number, number]] => [place([a, y0, w]), place([b, y0, w]), place([b, y1, w]), place([a, y1, w])]
  spot.quad({ material: 'darkGlass', corners: rect({ a: -half, b: half, y0: 0, y1: height, w: 0.02 }), colour: pane })
  for (const [a, b, y0, y1] of [[-half - 0.14, -half, -0.15, height + 0.2], [half, half + 0.14, -0.15, height + 0.2], [-half, half, height, height + 0.2], [-half, half, -0.15, 0]]) {
    spot.quad({ material: 'redBrick', corners: rect({ a, b, y0, y1, w: 0.07 }), colour: pale })
    spot.quad({ material: 'redBrick', corners: [place([b, y0, 0.07]), place([b, y0, -0.05]), place([b, y1, -0.05]), place([b, y1, 0.07])], colour: pale })
    spot.quad({ material: 'redBrick', corners: [place([a, y0, -0.05]), place([a, y0, 0.07]), place([a, y1, 0.07]), place([a, y1, -0.05])], colour: pale })
  }
  spot.quad({ material: 'metal', corners: rect({ a: -0.02, b: 0.02, y0: 0, y1: height, w: 0.03 }), colour: pale })
}
