import { ColorManagement, NoToneMapping, type QuadMesh, type WebGPURenderer } from 'three/webgpu'

/** Fills the screen with colours that are already those of the screen; isOver keeps what is there */
export function drawQuad({ renderer, quad, isOver = false }: { renderer: WebGPURenderer; quad: QuadMesh; isOver?: boolean }) {
  const { toneMapping, outputColorSpace, autoClear } = renderer
  Object.assign(renderer, { toneMapping: NoToneMapping, outputColorSpace: ColorManagement.workingColorSpace, autoClear: !isOver })
  quad.render(renderer)
  Object.assign(renderer, { toneMapping, outputColorSpace, autoClear })
}
