# 01 · Declare Block, Build Order & Lighting Calibration

Write the declare block **before** any Three.js or shader code so every light, shadow, fog tint, and camera shares one visual truth.

## Declare Block (Volcanic Black-Sand Coast & Storm Lighthouse)

```text
WORLD:      Icelandic volcanic black-sand coast with hexagonal basalt sea stacks, crashing surf foam, and a weathered cliffside lighthouse
TIME:       Golden hour sunset transitioning smoothly through twilight dusk into stormy blue hour with a sweeping volumetric lighthouse beam
HERO SHOT:  Low shoreline ground-level view looking past wet black basalt cobbles and bright white receding surf foam across a golden sun-glint ocean path toward towering basalt cliffs and the lit lighthouse on the headland
DIRECTION:  Custom two-state transition combining Golden Hour Coast -> Volcanic Black-Sand Beach & Stormy Blue Hour
CAMERA:     Ground level shoreline + low cliffside sweep + close lighthouse beam shot (4 presets + auto camera + WASD/orbit)
DIALS:      REALISM 9 · DENSITY 8 · LIFE 8
```

## Five-System Build Order

Build and verify one system at a time — never dump terrain, water, sky, rocks, and hero props into one unverified pass:

1. **Terrain & Basalt Foundations** (`src/lib/terrain.js`, `src/geology.js`)
   - Shape the beach slope, headland cliff, and offshore seabed together so every downstream system reads exact surface heights.
   - Sample triangle heights when grounding boulders, scree, and grass so zero instances float (`60,793` instances checked, `0` detached).
2. **Single-Sun Sky, Fog & Atmosphere** (`src/lib/atmosphere.js`, `src/lib/timeofday.js`, `src/lib/lighting.js`)
   - One azimuth and elevation track feeds the sky dome, directional shadows, fog tint, ocean reflections, and lamp power simultaneously.
   - Never use flat grey ambient fill to "fix" dark shadows — carry the sky's hue into shaded faces.
3. **Ocean Surface & Shoreline Foam** (`src/ocean.js`)
   - Share seabed height attributes with the water mesh so the breaking white foam hugs the real, moving swash contour rather than a camera-aligned edge.
   - Drive water displacement and Fresnel sky reflection with multi-octave swells in TSL.
4. **Hero Lighthouse, Cottage & Volumetric Beam** (`src/lighthouse.js`, `src/beam.js`)
   - Build layered silhouette scale: tapered masonry shaft, corbelled gallery, iron balusters, glazed lantern, Fresnel rings, copper cupola, and keeper's cottage windows (`#ffbe6b`).
   - Stop the ray-marched volumetric mist beam against scene depth and pair it with a synced spot light spilling across cliff rock.
5. **Environmental Life & Polish** (`src/life.js`, `src/props.js`, `src/lib/renderer.js`)
   - Wind-bending cliff grass from anchored roots, ballistic sea spray fading softly against rock/wave depth, and banking gulls on independent flap phases.
   - Post chain: 4× MSAA → capped bloom strictly on true HDR light sources → ACES Filmic tone mapping → subtle display-space color grade.

## Calibrated Lighting Anchors

| State | Sun Elevation | Sun / Key Tint | Sky / Fill | Aerial Haze | Exposure |
|---|---:|---|---|---|---|
| **Golden Hour (`time = 0.05`)** | `6°` | `#ffbf7a`, `3.2` | sky `#a9c4e8`, ground `#5a4636`, `0.5` | `#e6b98f` warm coastal mist | `0.85` |
| **Twilight Dusk (`time = 0.50`)** | near horizon | rose-amber horizon glow | deep indigo-violet zenith | crimson-slate coastal band | balanced |
| **Stormy Blue Hour (`time = 1.00`)** | below horizon | sweeping warm-amber Fresnel beam | `#1a2b4a`–`#2d4266` luminous storm slate | cool slate-blue sea mist | crisp dusk |

## Reproducible Local Capture Flow

```sh
npm install
npm run build
npm run capture    # 930 lossless 1920x1080 frames + 3 stills in ./out/
npm run encode     # H.264 60fps, 15.5s, silent (-an) MP4 + 3x2 contact sheet
```

Want the full self-critique prompt templates (GPT-6.3 Astra `persistent` & Claude Opus 5.6 `max`), Blender 5.2.3 LTS Cycles MCP scripts, 12-preset lighting JSON, and 14 verified 3D repos? Visit **[phoscult.ai/3d](https://phoscult.ai/3d)**.
