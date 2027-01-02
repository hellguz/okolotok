import type { Material, Node } from 'three/webgpu'
import { cross, dFdx, dFdy, float, floor, fwidth, max, mix, mod, normalView, positionView, smoothstep, texture, textureSize, vec2, vec3 } from 'three/tsl'
import { findScans } from './find-scans'
import { pickFromKey } from './pick-from-key'
import { viewModes } from './view-mode-list'

/** Sides of the squares in texture pixels, and how dark every other one is */
const boards = [{ side: 64, dark: 0.42 }, { side: 8, dark: 0.8 }, { side: 1, dark: 0.85 }]
/** Millimetres of a texture pixel at the first colour of the key; each further colour is twice as much */
const finest = 0.5
const untextured = vec3(0.42, 0.47, 0.55)

/** The chessboard on the textures of a surface in the colour of their real size, and the colour for how well they fit the screen; share is the part of the screen's width that is drawn */
export function drawScanCheck({ material, share }: { material: Material; share: Node<'float'> }) {
  const shade = normalView.z.mul(0.25).add(0.75)
  const scans = findScans(material)
  if (scans.length === 0) return { chess: untextured.mul(shade), fit: vec3(0.35).mul(shade) }
  const area = cross(dFdx(positionView), dFdy(positionView)).length().max(1e-12)
  const [chess, fit] = [vec3(0).toVar(), vec3(0).toVar()]
  for (const { map, st, share: covered = float(1) } of scans) {
    const at = st.mul(vec2(textureSize(texture(map), 0))).toVar()
    const [across, down] = [dFdx(at), dFdy(at)]
    const texels = across.x.mul(down.y).sub(across.y.mul(down.x)).abs().max(1e-8).toVar()
    const millimetres = area.div(texels).sqrt().mul(1000)
    chess.addAssign(pickFromKey({ key: viewModes.chess.key, at: millimetres.div(finest).log2() }).mul(drawBoards(at)).mul(covered))
    // two steps to the finer side of an even match are the first colour
    const steps = texels.mul(share).mul(share).log2().mul(0.5)
    fit.addAssign(pickFromKey({ key: viewModes.fit.key, at: float(2).sub(steps) }).mul(covered))
  }
  return { chess: chess.mul(shade), fit: fit.mul(shade) }
}

function drawBoards(at: Node<'vec2'>) {
  return boards.map(({ side, dark }) => drawBoard({ at, side, dark })).reduce((all, one) => all.mul(one))
}

/** Squares smaller than a few pixels of the screen would flicker, so they turn into their mean */
function drawBoard({ at, side, dark }: { at: Node<'vec2'>; side: number; dark: number }) {
  const cells = at.div(side)
  const isBright = mod(floor(cells.x).add(floor(cells.y)), 2)
  const blur = smoothstep(0.12, 0.4, max(fwidth(cells.x), fwidth(cells.y)))
  return mix(mix(float(dark), float(1), isBright), float((1 + dark) / 2), blur)
}
