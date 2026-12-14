# Hamilton showroom reference notes

These are interactive reconstructions of seven racing seasons. The [race photographs](public/images/cars/ATTRIBUTION.md) guide colour, markings and tyre selection. The additional views and engineering illustrations below were consulted for shape and packaging. They are not bundled assets. Launch, testing and race configurations differ, sometimes within the same weekend.

## Chassis studies

- **2007 McLaren MP4-22** · [Autosport's overhead photograph and rear drawing](https://www.autosport.com/general/news/tech-analysis-mclaren-mp4-22-5077370/5077370/) show the integrated chimney and winglet, shrinking rear deck and twin support posts. The Canada photo guides the three-element front treatment, open wheels and lower cockpit sides. Paired exhaust outlets sit on the upper shoulders.
- **2008 McLaren MP4-23** · [Paddy Lowe's design overview](https://www.autosport.com/f1/news/technical-analysis-of-the-mclaren-mp4-23-4418421/4418421/) and [suspension and inlet close-ups](https://www.autosport.com/general/news/tech-analysis-mclaren-mp4-23-5078746/5078746/) inform the higher forward profile, padding and tighter exhaust spacing. The Silverstone photo supplies the bridge and covered wheels. The [front fairing port](https://www.motorsport.com/f1/news/how-mercedes-has-taken-brake-design-to-the-next-level/4774938/) represents one of several designs. Both McLarens use a four-groove dry tread, even though the British race was wet.
- **2014 Mercedes W05** · [Jerez nose, cooling and exhaust details](https://www.autosport.com/f1/news/tech-analysis-mercedes-f1-w05-5103030/5103030/) guide the inverted U at the tip, paired pillars and single turbo outlet. The blue wet tyres follow the Suzuka photograph. Drainage cuts are a texture approximation.
- **2018 Mercedes W09** · [Silverstone launch views](https://www.formula1.com/en/latest/article/world-champions-mercedes-unveil-2018-challenger.7lAHHvEFJ6UUiIuEm4guwm.7lAHHvEFJ6UUiIuEm4guwm), [suspension drawings](https://www.formula1.com/en/latest/article/tech-tuesday-how-mercedes-unique-rear-suspension.5nxKFYYsoggUEaCKY0YYua) and [RaceFans analysis](https://www.racefans.net/2018/02/25/mercedes-w09-technical-analysis/) inform raised uprights, the under-nose cape, stacked wing elements and forked rear support.
- **2019 Mercedes W10** · [Barcelona front and side views](https://www.formula1.com/en/latest/article/why-mercedes-brought-such-a-heavily-revised-car-to-test-2.1LtnfYtp4oLgQVEXOCw4DH) guide the transition to a wide five-element wing, simplified outer tips, descending sidepods and turquoise mirror housings.
- **2020 Mercedes W11** · [Formula 1's W10/W11 comparison](https://www.formula1.com/en/latest/article/rapid-reaction-evolution-or-revolution-our-first-take-on-mercedes-2020-f1.1ZwSK05Jkid9vEmECD0Tdi.1ZwSK05Jkid9vEmECD0Tdi) guides the short, wide inlets and shifted rear links. The black finish follows the Mugello photograph rather than the silver launch scheme.
- **2025 Ferrari SF-25** · [Ferrari suspension comparison and head-on views](https://www.formula1.com/en/latest/article/tech-analysis-the-significant-changes-that-are-giving-ferrari-confidence-in.2XQT2NTtK70LNqMKCaEGZO) guide front and rear pull-rods, the recessed radiator mouths and undercut. The Austria photograph guides white-banded tyres, red covers, front wing graphics and the halo.

## Scale and limits

One scene unit approximates one metre. [Pirelli's size change](https://press.pirelli.com/pirelli-in-formula-1/) gives front/rear widths of 245/325 mm for the earlier hybrid and 305/405 mm from 2017. The SF-25 uses the [FIA 2025 dry envelope](https://legal.fia.com/web/appeloffre.nsf/0F43EC70A0FACADFC1258991006043A9/%24FILE/ITT%20F1%20TYRES%202025-2027%20%28including%20F2%20and%20F3%29_UPDATE%2014.04.2023.pdf?openelement=#page=45) of 720 mm diameter on 18-inch rims. Axle spacing, contours, section thicknesses and component positions are estimates.

The [Mercedes control descriptions](https://www.mercedesamgf1.com/news/explained-driver-workload-during-a-lap) guide the wheel layout. The cockpit uses representative controls, passive displays and generic belts. Engine view illustrates two banks of four or three cylinders, induction, headers, radiators and transmission. The [MP4-22 specifications](https://www.f1technical.net/news/4663) and [MP4-23 factfile](https://www.f1technical.net/news/7906) guide the V8 layout. The [2025 power unit overview](https://www.f1technical.net/news/27325) describes the final season of this 1.6-litre hybrid formula. The Mercedes split compressor/turbine layout follows the W09 technical drawings linked above. Ferrari turbo placement, plumbing, heat shielding, internal controls and other hidden details are illustrative. No internal CAD, moving valve train or accurate thermal simulation is implied.

## Updating the models

Run `node scripts/bakeCars.mjs` from the frontend directory after geometry changes. Append chassis IDs to regenerate only those cars. The visibility bytes must follow the order of opaque mesh vertices. Run `node --test scripts/checkCars.test.mjs` to check the meshes, bodywork separation and lighting files. Engine mode uses dynamic lighting because the exterior bake includes panels that have been removed.

### Studio views

The opening and reset views use a Cycles render of the same exterior mesh. Orbit, zoom and detail views use WebGL. Imported GLB files bypass the portrait. Rebuild portraits after changes to geometry, paint, decals, framing or studio lighting. The generated images are served directly, so the frontend build does not require Blender.

From `frontend`, with Node 22+ and Blender 4.3.2 on PATH, run

```bash
tools=$(mktemp -d)
npm install --prefix "$tools" --no-audit --no-fund @napi-rs/canvas@0.1.80
NODE_PATH="$tools/node_modules" node scripts/studio/export.mjs "$tools/scenes"
for id in mp4-22 mp4-23 w05 w09 w10 w11 sf-25; do
  blender -b --factory-startup --python-exit-code 1 -P scripts/studio/render.py -- \
    "$tools/scenes/$id" "public/images/cars/studio/$id.webp" 1824 24 || exit 1
done
```

The exporter also accepts chassis IDs after the output directory. Use the same IDs in the render loop. Canvas text uses installed system fonts, so check lettering before replacing images from a different machine.
