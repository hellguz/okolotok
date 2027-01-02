import { BackSide, BoxGeometry, Color, DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, Scene, type WebGLRenderer } from 'three'

/** Place, size and brightness of the soft boxes */
const boxes = [[0, 5.9, 0, 11, 11, 5], [-9.8, 1, 2, 9, 6, 3.2], [9.8, 2, -3, 5, 7, 2], [0, 1, 9.8, 12, 4, 1.6]]

/** Light of a photo studio, for the shade of the white model */
export function createStudio(renderer: WebGLRenderer) {
  const room = new Scene()
  room.add(new Mesh(new BoxGeometry(20, 12, 20), new MeshBasicMaterial({ color: '#8f8e8b', side: BackSide })))
  for (const [x, y, z, width, height, power] of boxes) {
    const box = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ color: new Color(power, power, power * 0.97), side: DoubleSide }))
    box.position.set(x, y, z)
    box.lookAt(0, 0, 0)
    room.add(box)
  }
  const maker = new PMREMGenerator(renderer)
  const { texture } = maker.fromScene(room, 0.03)
  maker.dispose()
  return texture
}
