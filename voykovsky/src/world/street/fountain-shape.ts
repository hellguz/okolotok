/** Flower-shaped fountain in the garden of 1-й Новоподмосковный переулок 4, in metres. Texts tell of a bowl like a flower cast in the 1950s and painted in 2014; no photo shows it, so every number is a guess. Change them here; its place is in data/reference/yards.json and the ground it blocks in scripts/street_objects.py, its season in src/environment/environment.ts */
export const fountainShape = {
  radius: 2.6,
  petals: 8,
  /** How far the notches between the petals reach in, as a share of the radius */
  notch: 0.16,
  rim: { height: 0.48, width: 0.26 },
  waterLevel: 0.34,
  /** Small bowl in the middle */
  cup: { radius: 0.85, height: 1.05, petals: 8 },
  /** Metres the jet rises above the small bowl */
  jet: 0.9,
  colours: {
    concrete: '#c9c5b9',
    inside: '#7fa3a3',
    /** One petal after the other, then the patches of the pattern on them */
    petals: ['#d8d3c4', '#4f9aa8', '#d8d3c4', '#d98a3c'],
    pattern: ['#c2483c', '#e0b73f', '#3b6f9c', '#efece2', '#4d8a5c'],
  },
}
