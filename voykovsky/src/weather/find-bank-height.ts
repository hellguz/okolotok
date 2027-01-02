import { bank } from './snow-bank'

/** A heap as steep as snow lies, from its kilograms per metre of road */
export function findBankHeight(weight: number) {
  return Math.min(Math.sqrt((weight / bank.density) * 0.65), bank.most)
}
