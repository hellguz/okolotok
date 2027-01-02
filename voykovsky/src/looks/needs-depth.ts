import { looks } from './looks'

/** Smoke and silk read how far things are away */
export function needsDepth(name: string) {
  const effect = looks[name]?.effect
  return effect === 'smoke' || effect === 'silk'
}
