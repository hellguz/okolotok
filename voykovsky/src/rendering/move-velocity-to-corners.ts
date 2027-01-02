import { modelViewMatrix, positionLocal, positionPrevious, velocity, vertexStage } from 'three/tsl'

/** Lets three.js find where a point was in the picture before from its corners: the place in the picture now and before is worked out once per corner and carried to the pixels, which only divide. three.js multiplies four matrices and two points in every pixel of every material for it; the result is the same, as both places are straight between the corners. Call it before the first material is compiled */
export function moveVelocityToCorners() {
  velocity.setup = () => {
    const now = vertexStage(velocity.currentProjectionMatrix.mul(modelViewMatrix).mul(positionLocal))
    const before = vertexStage(velocity.previousProjectionMatrix.mul(velocity.previousCameraViewMatrix.mul(velocity.previousModelWorldMatrix)).mul(positionPrevious))
    return now.xy.div(now.w).sub(before.xy.div(before.w))
  }
}
