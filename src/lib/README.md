# Coast renderer

These ES modules adapt the [world-taste](https://github.com/StarKnightt/world-taste) WebGPU kit by Prasenjit Nayak. The kit's [MIT license](LICENSE) is included.

| Module | Responsibility |
| --- | --- |
| `renderer.js` | Hardware WebGPU detection, two multisampled colour passes, the light mask, bloom, ACES, grade and pixel-aligned wipe |
| `atmosphere.js`, `lighting.js`, `timeofday.js` | Shared light direction, cloud deck, height fog, filtered sky, shadows and exposure |
| `core.js`, `globals.js`, `noise-textures.js` | Seeded random streams, shared TSL uniforms and procedural fields |
| `terrain.js` | Charcoal sand, the wet band, fractured rock and moss |
| `grass.js`, `shading.js` | Instanced grass, light transmission and rolling wind |
| `director.js`, `world-taste-hook.js` | Camera paths, orbit and movement, live comparison, repeatable views and slow motion |

The coastline, station, ocean, beam and wildlife live one directory up. See the [project guide](../../README.md) for recording and controls.
