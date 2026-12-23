![Volcanic Black-Sand Coast & Storm Lighthouse — Golden Hour (100% Pure Code Three.js r187 WebGPU)](docs/after_golden.webp)

# Volcanic Black-Sand Coast & Storm Lighthouse

**100% pure-code Three.js r187 WebGPU + TSL coastal world built by `GPT-6.3 Astra (persistent)`** — zero downloaded 3D models, zero texture images, zero AI video, zero audio files.

Drag a divider across the **exact same camera** to compare a naive 1-line `Default Prompt` against a calibrated `Director Prompt`, then sweep smoothly from golden-hour sunset into stormy blue hour as the rotating Fresnel lighthouse beam cuts through coastal mist.

**[Launch Live in Browser + 24-Module AI 3D Studio → phoscult.ai/3d](https://phoscult.ai/3d)** · [Prompt Guides](prompts/) · [Real Photo Study](refs/observations.md) · [Photo Credits](refs/CREDITS.md)

---

## Default Prompt vs Director Prompt (Same Model, Same Camera)

| Default Prompt (`?mode=default`) | Director Prompt — Golden Hour (`?mode=director&time=0.05`) | Stormy Blue Hour (`?mode=director&time=1`) |
| :---: | :---: | :---: |
| ![Default Prompt flat low-poly coast](docs/before_hero.webp) | ![Director Prompt golden hour coast](docs/after_golden.webp) | ![Director Prompt stormy blue hour lighthouse beam](docs/after_bluehour.webp) |
| Flat cyan plane, grey untinted fog, cone rocks | Wet black sand, TSL surf foam, sun glint, basalt stacks | Luminous slate-blue dusk, cottage glow, volumetric mist beam |

## 15.5s Film Contact Sheet (1920 × 1080 · 60 fps · Silent)

![Six keyframes from the encoded 15.5s 60fps MP4](docs/video_contact_sheet.png)

*Recorded deterministically on an NVIDIA GeForce RTX 5080 (930/930 byte-identical frames across fresh Chrome launches, 72 FPS at 1280×720, H.264 `yuv420p`, `0` audio streams).*

---

## Why This Repo Is Useful

- **100% procedural WebGPU + TSL:** Every rock, hexagonal basalt shaft, wave crest, foam ribbon, cloud bar, grass blade, seabird, lantern mullion, and mist ray is generated in JavaScript/TSL.
- **Exact split-screen wipe:** Two 4× MSAA scene passes share one perspective camera so `Default` vs `Director` stays pixel-aligned at every frame.
- **Zero floating geometry:** `60,793` grounded instances checked directly against the real terrain triangles (`0` detached).
- **Reproducible video pipeline:** Includes `tools/capture.mjs`, `tools/encode.mjs`, and `window.__stepFrame(dt)` for deterministic 60 fps silent MP4 exports.
- **Dual Vite builds:** Single-file standalone HTML (`dist/`) **and** strict-CSP external-asset iframe embed (`dist-embed/` — `0` inline `<script>`, `0` `<style>`).
- **Actionable prompt guides included:** See [`prompts/`](prompts/) for the exact declare block, Default-vs-Director diff, and 20-point real-browser audit checklist.

---

## Quick Start

Requires Node.js, npm, and a browser with hardware WebGPU (tested on Node 26.7.0 and desktop Chrome on RTX 5080).

```sh
npm install
npm run dev
```

Open the local URL printed by Vite (`localhost` provides the secure context required by WebGPU). If WebGPU is unavailable in a visitor's browser, the page renders a clean monochrome fallback card instead of crashing.

---

## Interactive Controls

| Input | Action |
| --- | --- |
| `1` / `2` / `3` / `4` | Switch cameras: beach hero, waterline shore, cliff sweep, low lighthouse |
| `B` | Toggle `Default` ↔ `Director` at the current camera |
| `Shift + drag` | Drag the vertical wipe divider to compare both renders live |
| `C` | Start / stop the automatic camera tour |
| `W` `A` `S` `D` | Move relative to the camera |
| Drag / wheel | Orbit / zoom (touch drag and pinch supported) |
| **Time** slider | Sweep continuously from sunset (`0.05`) → dusk (`0.50`) → storm blue hour (`1.00`) |
| **Beam** toggle | Toggle the rotating volumetric mist shaft and headland spot spill |

### URL Parameters

| Example | Effect |
| --- | --- |
| `?mode=default` | Open directly on the naive 1-line prompt render |
| `?cam=cliff&time=0.5` | Jump straight to the cliff sweep at twilight dusk |
| `?cam=lighthouse&time=1` | Jump to the low basalt shot with the storm beam |
| `?hud=0` | Hide every control for unobstructed viewing or capture |
| `?director=1` | Start automatically in camera tour mode |
| `?embed=1` | Compact single-row bottom bar for same-origin iframes |
| `?capture=1&hud=0` | Pause the live clock for deterministic frame stepping |

---

## Dual Builds

| Command | Output | Purpose |
| --- | --- | --- |
| `npm run build` | `dist/index.html` | Self-contained standalone single-file HTML |
| `npm run build:embed` | `dist-embed/` | Strict-CSP external JS & CSS (`script-src 'self'; style-src 'self'`) |

Serve the contents of `dist-embed/` at `/3d/demo/` and load `/3d/demo/?embed=1` in an iframe. On browsers without WebGPU, the fallback card tries `/3d/media/after_golden.webp` and `/3d/media/after_bluehour.webp` and gracefully keeps its monochrome SVG line illustration if unavailable.

---

## Repository Map

```text
volcanic-lighthouse-3d/
├── src/
│   ├── main.js            # Boot, HUD, WebGPU fallback & deterministic capture hooks
│   ├── world.js           # Camera presets, sun azimuth & Default low-poly scene
│   ├── ocean.js           # TSL multi-octave waves, Fresnel reflections & shoreline foam
│   ├── geology.js         # Hexagonal basalt columns, sea stacks, scree & wet cobbles
│   ├── lighthouse.js      # Masonry tower, gallery, Fresnel lens & keeper's cottage
│   ├── beam.js            # Depth-aware volumetric mist beam & synced headland spill
│   ├── life.js            # Ballistic sea spray & independent banking gull flocks
│   ├── props.js           # Grounded cliff tussocks & shore details
│   └── lib/               # Adapted world-taste WebGPU kit (sky, fog, light, post, grass)
├── prompts/
│   ├── 01-world-declare-and-build-order.md
│   ├── 02-default-vs-director-diff.md
│   └── 03-slop-audit-checklist.md
├── tools/
│   ├── capture.mjs        # Deterministic 1920x1080 capture via Chrome + Playwright
│   ├── encode.mjs         # H.264 60fps silent (-an) MP4 + ffprobe & 3x2 sheet export
│   ├── storyboard.mjs     # Exact 930-frame timeline & still definitions
│   ├── gpu.mjs            # Hardware WebGPU Chromium launcher
│   └── refs.mjs           # Wikimedia Commons CC0/CC-BY reference collector
├── docs/                  # Previews used in this README
└── refs/                  # Photo observations & CREDITS.md (photos excluded from git)
```

---

## Record the 15.5s 60 fps Silent Video

Install desktop Chrome plus `ffmpeg` and `ffprobe` on `PATH` (set `CHROME_PATH` if Chrome lives in a custom path). Outputs write cleanly to `./out/` (override with `OUT_DIR`).

```sh
npm run build
npm run capture    # 930 lossless 1920x1080 PNG frames + 3 WebP stills
npm run encode     # ./out/volcanic_lighthouse_3d.mp4 (H.264, 60fps, -an) + contact sheet
```

To regenerate only the three hero stills:

```sh
npm run capture -- --stills-only
```

### Deterministic Frame API

Open `?capture=1&hud=0` or call from DevTools:

```js
const status = await window.__worldReady
if (status.webgpu) {
  window.__setCaptureState({
    mode: 'director', camIndex: 0, camProgress: 0, time: 0.05,
    wipe: 0.5, seconds: 1.5, beamAngle: null, showLabels: false
  })
  await window.__stepFrame(1 / 60)
}
```

- `wipe` overrides `mode` (`0` = full Default, `1` = full Director; wipe sweeps left-to-right).
- `camIndex`: `0` `hero`, `1` `shore`, `2` `cliff`, `3` `lighthouse` (named views including `wide` are supported).
- `window.__worldTaste` exposes `setCamera(name)` and `setTimeScale(0.25)` for slow-motion inspection.

---

## Explore the Full 24-Module AI 3D Studio

The interactive web studio at **[phoscult.ai/3d](https://phoscult.ai/3d)** includes:
- Interactive Before/After wipe slider + click-to-launch live WebGPU world
- Live 3D Lighting & Prompt Director (5 art directions × 2 engines × 2 models)
- 6 full prompt systems (self-critique workflows for GPT-6.3 Astra & Claude Opus 5.6, Blender 5.2.3 LTS Cycles MCP pipeline, dual-model `AGENTS.md` / `CLAUDE.md` guardrails)
- 6 working code & audit scripts (`world_audit.py`, `blender_cycles_audit.py`, `webgpu_cinema_post.js`, `tod_lighting_rig.json`, `record_60fps_x.ps1`, repo quickstart)
- 14 verified open-source 3D MCPs, engines, AI mesh generators & CAD tools (`340K+ ★` combined)

---

## Credits & License

- Procedural scene, shaders, prompts, and tooling: **[MIT License](LICENSE)**.
- WebGPU renderer & environment kit adapted from [world-taste](https://github.com/StarKnightt/world-taste) by Prasenjit Nayak ([MIT](src/lib/LICENSE)).
- [Three.js](https://github.com/mrdoob/three.js) and addons: MIT License by the three.js authors.
- Photographic study references (Wikimedia Commons — used strictly for visual calibration, excluded from builds and version control): see [refs/CREDITS.md](refs/CREDITS.md) for individual authors and CC0/CC-BY/CC-BY-SA licenses.
