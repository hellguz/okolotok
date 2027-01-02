import { parkedVehicles } from '../geometry/parked-vehicles'
import { local } from '../place/local'
import type { ParkedCarData } from './create-parked-cars'

type Entry = ParkedCarData['cars'][number]

/** Puts the bodies that are usual at the place for those of the data, each as often as place.json says; without stand-ins the data stays as it is */
export function chooseLocalCars(data: ParkedCarData): ParkedCarData {
  const { standIns } = local.cars
  if (Object.keys(standIns).length === 0) return data
  const cars = [...data.cars]
  for (const [name, shares] of Object.entries(standIns)) {
    const usual = findBody(name)
    const places = data.cars.map((_, i) => i).filter((i) => data.cars[i][3] === usual).sort((a, b) => scatter(data.cars[a]) - scatter(data.cars[b]))
    const choices = Object.entries(shares).map(([other, share]) => ({ body: findBody(other), share, given: 0 }))
    places.forEach((place, i) => {
      // whoever lags most behind its share is next, so that each is seen even among few cars
      const next = choices.reduce((best, choice) => (choice.share * (i + 1) - choice.given > best.share * (i + 1) - best.given ? choice : best))
      next.given++
      const [x, z, angle, , ...rest] = data.cars[place]
      cars[place] = [x, z, angle, next.body, ...rest]
    })
  }
  return { ...data, cars }
}

function findBody(name: string) {
  const index = parkedVehicles.findIndex((vehicle) => vehicle.name === name)
  if (index < 0) throw new Error(`place.json names a car ${name}, there are only ${parkedVehicles.map((vehicle) => vehicle.name).join(', ')}`)
  return index
}

/** The same number for the same place, without order between neighbours */
function scatter([x, z]: Entry) {
  const value = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453
  return value - Math.floor(value)
}
