import { AddEquation, CustomBlending, OneFactor, SrcAlphaFactor, ZeroFactor } from 'three/webgpu'

/** Settings of a material that adds light to the picture but leaves its alpha alone, in which water notes how much it mirrors */
export const addsLight = { blending: CustomBlending, blendEquation: AddEquation, blendSrc: SrcAlphaFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor, blendEquationAlpha: AddEquation } as const
