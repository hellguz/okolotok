import type { WebGPURenderer } from 'three/webgpu'
import { applyLaptopSettings } from '../apply-laptop-settings'
import { config } from '../config'
import { pickLevel } from '../pick-level'
import { readSharpness } from '../pick-sharpness'
import type { ScaledPipeline } from '../rendering/scaled-pipeline'

/** The level of this computer after another one was asked for in the settings panel, and the sharpness that belongs to it unless a visitor has chosen one; usualScale is what a strong computer draws */
export async function findLevel({ renderer, pipeline, chip, usualScale }: { renderer: WebGPURenderer; pipeline: Pick<ScaledPipeline, 'setScale'>; chip: string; usualScale: number }) {
  const { level } = await pickLevel({ renderer, isFixed: false, chip })
  if (readSharpness()) return level
  config.picture.scale = usualScale
  if (level === 'laptop') applyLaptopSettings()
  pipeline.setScale(config.picture.scale)
  return level
}
