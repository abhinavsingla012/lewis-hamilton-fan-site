# World Circuits — asset provenance

## Detailed obsidian atlas

- Country distinction: the packed terrain texture's blue channel now stores an adjacency-aware visual tone derived from the same Natural Earth country polygons. Neighboring countries receive contrasting muted shades; these colors are solely a readability aid, not statistical or political classifications. Geometry and real elevation are unchanged. `detail-manifest.json` records `country-tones-v1` and the ISO-to-tone mapping.

- `countries-50m.geojson` and `coastlines-50m.geojson`: Natural Earth 1:50m vector data, public domain. Coordinates rounded to four decimal places; nonessential properties removed. The original 110m source remains for the historical snapshot generator but is no longer used by the globe.
- `earth-terrain-4k.webp` and `earth-terrain-2k.webp`: packed rendering assets built from the above land polygons and the Natural Earth III SRTM-derived terrestrial bump map, Tom Patterson. Public mirror: https://github.com/turban/webgl-earth/blob/master/images/elev_bump_4k.jpg ; provenance: https://blog.mastermaps.com/2013/09/creating-webgl-earth-with-threejs.html ; public-domain terms: https://shadedrelief.com/natural3/pages/use.html . Cropping/projection are unchanged; elevation is resampled and used as stylized shader relief, not a vertically scaled physical model.
- Circuit SVG previews are now color-tinted in the interface. Their original geometry remains unchanged.
- `detail-manifest.json` records source download URLs, projection, channels, and resolutions. Rebuild with `scripts/build_globe_detail.py` using backend environment source URLs.

- Circuit layout SVGs: Jules Roy, https://github.com/julesr0y/f1-circuits-svg — Creative Commons Attribution 4.0 International, https://creativecommons.org/licenses/by/4.0/. Geometry unchanged; scaled in the interface. Each record identifies its layout and applicable seasons.
- Country outlines: Natural Earth (1:110m Admin 0 Countries), public domain, https://www.naturalearthdata.com/about/terms-of-use/. Properties reduced for file size; boundary coordinates preserved. Borders are a cartographic reference, not a statement of political recognition.
- Country flag SVGs: flag-icons, https://github.com/lipis/flag-icons. MIT License. Copyright (c) 2013-2026 Panayiotis Lipiridis.

## MIT License (flag-icons)

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.