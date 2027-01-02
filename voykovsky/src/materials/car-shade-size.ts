import { config } from '../config'

const [besideCorners, alone] = [{ reach: 0.35, fades: 0.45, dark: 0.8 }, { reach: 0.6, fades: 0.3, dark: 0.92 }]

/** Metres by which the shade below a car reaches out from its body and fades in again under it, and its share of black. Without the dark corners of the finished picture, which make up about half of it beside the wheels, the patch does that alone. The corners can be switched while the page runs, so read it when it is used */
export function carShadeSize() {
  return config.picture.hasOcclusion ? besideCorners : alone
}
