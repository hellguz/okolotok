# Voykovsky, Moscow

A few blocks around Voykovskaya metro station in northern Moscow, about 640 x 550 m, to walk through in the browser: **[open the model](https://hellguz.github.io/okolotok/voykovsky/)**.

Maps give the outlines and heights. Surfaces, facades, signs and small details follow street photos. Photos were only looked at and measured: no photo pixels are in the model.

## Run
Needs Node, pnpm and a browser with WebGPU, such as Chrome.

```sh
pnpm install
pnpm dev
```

**On a phone in the same Wi-Fi:** run `npx vite build`, then `node scripts/serve-phone.mjs <this computer's Wi-Fi address>`. The phone warns about the self-signed certificate once.

The scripts that prepare the data need Python 3.12 with `requirements.txt` and source files that are not in this repository. The finished data is in `public/data`.

**Compare with real photos:** after `npx vite build`, run `node scripts/compare-with-photos.mjs <name>`. It needs the photos, which are not in this repository. First findings: [DIFFERENCES.md](DIFFERENCES.md).

How it was made: [HOW-IT-WAS-MADE.md](../HOW-IT-WAS-MADE.md).

## Controls
| Key | |
|---|---|
| Left button held | look around |
| WASD or arrows | walk |
| Shift | run |
| 1-6 | jump to a viewpoint |
| F | fly, and land again |
| G | settings: weather, time, season, picture |

On a phone, the on-screen controls do the same.

## Sources
- **Map:** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL
- **Terrain:** produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved
- **Terrain check:** GEDTM30 v1.2.0, OpenLandMap / OpenGeoHub, CC BY 4.0, https://doi.org/10.5281/zenodo.18887460
- **Trees:** Meta and World Resources Institute (WRI) - 2026. Version 2 High Resolution Canopy Height Maps (CHMv2). Source imagery for CHM © 2016 Vantor. Accessed 27 December 2026. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), modified. Three trees also follow iNaturalist records by Mirosław D. Sobolew and Dmitrii Mostovoi, CC BY 4.0
- **Details seen in street photos:** [Mapillary](https://www.mapillary.com) contributors, CC BY-SA; © Grab and [KartaView](https://kartaview.org) Contributors, CC BY-SA 4.0
- **Details seen in other photos:** Wikimedia Commons and iNaturalist; authors and licences per photo in [open-photos.json](data/sources/open-photos.json)
- **Textures:** [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com), CC0
- **People:** bodies and clothes made with [MakeHuman and MPFB](https://static.makehumancommunity.org), CC0; steps and gestures from [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT
- **Fonts of the signs:** Golos Text, Montserrat, Oswald, Russo One, Lobster, Pacifico, Comfortaa, Playfair Display and Nunito, SIL Open Font License 1.1, texts in [public/data/font-licences](public/data/font-licences)
- **Code of others:** [three.js](https://threejs.org) and parts that follow [wobble-fx](https://github.com/dxu/wobble-fx), both MIT, texts, also the one of Rocketbox, in [public/licences.txt](public/licences.txt)

The derived map data in `public/data` and `data/reference` is available under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
