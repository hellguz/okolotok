import type { EnvironmentSettings } from '../environment/environment'

/** Names of the causes that somebody set by hand; other numbers belong to a scenario or an address and go with it */
export function listByHand({ byHand }: Pick<EnvironmentSettings, 'byHand'>) {
  return byHand === '' ? [] : byHand.split(',')
}
