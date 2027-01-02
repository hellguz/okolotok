import { BufferAttribute, BufferGeometry } from 'three/webgpu'
import { leafKinds, type LeafKind } from './leaf-kinds'

/** Where the ring of corners lies that lets a leaf bend, as a share of the way to its rim */
const innerRing = 0.55

/** One leaf that can take the outline of every kind: position holds the small one and in z 0 for the middle, 1 for the rim and -1 for the end of the stalk; broad holds the heart in xy and the maple in zw. In half lengths, the tip points along x */
export function createLeafGeometry() {
  const outlines = { heart: traceOutline('heart'), maple: traceOutline('maple'), small: traceOutline('small') }
  const positions: number[] = [0, 0, 0]
  const broad: number[] = [0, 0, 0, 0]
  const indices: number[] = []
  const count = outlines.heart.length
  for (const ring of [innerRing, 1]) for (let i = 0; i < count; i++) {
    positions.push(outlines.small[i][0] * ring, outlines.small[i][1] * ring, ring)
    broad.push(outlines.heart[i][0] * ring, outlines.heart[i][1] * ring, outlines.maple[i][0] * ring, outlines.maple[i][1] * ring)
  }
  for (let i = 0; i < count; i++) {
    const [a, b] = [1 + i, 1 + ((i + 1) % count)]
    indices.push(0, a, b, a, a + count, b + count, a, b + count, b)
  }
  const stalk = positions.length / 3
  for (const [x, y, ring] of [[-0.1, 0.025, 0], [-0.1, -0.025, 0], [-1.05, 0.1, -1]]) {
    positions.push(x, y, ring)
    broad.push(x, y, x, y)
  }
  indices.push(stalk, stalk + 1, stalk + 2)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  // three derives roughness from it, even though bendLeaf() works out the normals
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(positions.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3))
  geometry.setAttribute('broad', new BufferAttribute(new Float32Array(broad), 4))
  geometry.setIndex(indices)
  return geometry
}

function traceOutline(kind: LeafKind) {
  const { outline } = leafKinds[kind]
  const sides = [...outline.map(([angle, away]) => [angle, away]), ...outline.slice(1, -1).reverse().map(([angle, away]) => [360 - angle, away])]
  return sides.map(([angle, away]) => [Math.cos((angle / 180) * Math.PI) * away, Math.sin((angle / 180) * Math.PI) * away])
}
