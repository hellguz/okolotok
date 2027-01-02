# 🎨 Looks

Seven looks drawn over the finished picture: clean, grain, dither, halftone, smoke, ribbed glass, silk. `realistic` is the default and adds no graphics work.

## 🔘 Choose
- Settings panel (G): look, amount, size, palette strength, palette
- Key L: next look. Phones: "Look" button
- Address: `?look=halftone`. Preview pictures: `--look halftone`

## ➕ Add one
- One entry in `src/looks/looks.ts`, plus a file if it needs a new texture

## 📏 Rules
- Draw in the last screen pass, after upscaling. Measured on Intel in one view: 0.01-0.03 ms, smoke 0.15, silk 0.20
- Grain, dither and halftone move along with the turning head, otherwise the pattern swims
- Smoke and silk are fixed to directions in the world and only touch sky and distance
- Coarse looks may render at lower sharpness: dither at 60 % saves about 1 ms
- Prove `realistic` is unchanged by comparing shader texts, texture count, passes and draws. Pixels already differ between two runs of the same build

## ⚠️ Weak points
- Dither loses thin branches and signs. Halftone makes small signs hard to read. Ribbed glass doubles thin poles
- Smoke and silk show little under trees
- Not tested: real phones, a mostly-sky view on Intel, pattern movement while walking
