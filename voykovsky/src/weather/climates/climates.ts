import type { Climate } from './climate'
import { helsinki } from './helsinki'
import { moscow } from './moscow'
import { weimar } from './weimar'

export type ClimateName = 'moscow' | 'weimar' | 'helsinki'

export const climates: Record<ClimateName, Climate> = { moscow, weimar, helsinki }
