import { passengerBodies } from './passenger-bodies'
import { germanBodies } from './german-bodies'
import { russianBodies } from './russian-bodies'
import { vanBodies } from './van-bodies'

/** All types of parked cars; the order of the first seven matches scripts/bake-parked-cars.py, the others only stand in for them where place.json says so. Length and width are the footprint for collisions; closed vans drive without windows */
export const parkedVehicles = [
  { name: 'hatchback', ...passengerBodies.hatchback },
  { name: 'sedan', ...passengerBodies.sedan },
  { name: 'suv', ...passengerBodies.suv },
  { name: 'van', ...vanBodies.van },
  { name: 'estate', ...passengerBodies.estate },
  { name: 'city-car', ...passengerBodies['city-car'] },
  { name: 'minibus', ...vanBodies.minibus },
  { name: 'compact-hatch', ...germanBodies.compactHatch },
  { name: 'small-estate', ...germanBodies.smallEstate },
  { name: 'delivery-van', ...germanBodies.deliveryVan },
  { name: 'old-sedan', ...russianBodies.oldSedan },
  { name: 'budget-sedan', ...russianBodies.budgetSedan },
  { name: 'budget-crossover', ...russianBodies.budgetCrossover },
  { name: 'bonnet-van', ...russianBodies.bonnetVan },
  { name: 'loaf-van', ...russianBodies.loafVan },
]
