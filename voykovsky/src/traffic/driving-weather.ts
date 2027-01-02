/** How people drive in the weather of now */
export interface DrivingWeather {
  /** Share of the usual speed */
  pace: number
  /** Metres per second squared: gentle braking, what the tyres hold at most, speeding up, and in bends */
  braking: number
  grip: number
  thrust: number
  sideways: number
  /** Seconds to the car in front */
  headway: number
  /** 0 to 1: how much the tail slides about */
  slide: number
}
