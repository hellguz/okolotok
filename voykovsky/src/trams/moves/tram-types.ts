import type { TramKindName } from './plan-day'
import { tatraType } from './tatra-type'
import type { TramType } from './tram-type'
import { vityazType } from './vityaz-type'

/** The trams that run here */
export const tramTypes: Record<TramKindName, TramType> = { modern: vityazType, old: tatraType }
