# 02 · Default Prompt vs Director Prompt Diff

Both `?mode=default` and `?mode=director` run from the **exact same camera coordinates, world scale, and WebGPU scene** (`src/world.js` & `src/main.js`). The difference in the opening 2.2-second wipe comes purely from explicit art direction, physically grounded shaders, and single-sun lighting constraints.

## Side-by-Side Technical Breakdown

| System | `?mode=default` (Typical 1-Line Prompt) | `?mode=director` (Constrained Director Spec) |
|---|---|---|
| **Beach & Sand** | Uniform smooth flat grey plane | Dark volcanic basaltic charcoal (`#14161a`–`#22262c`, never flat `#000000`) with wet darkening & grazing sky mirror inside the active swash zone |
| **Sea Stacks & Cliffs** | Low-poly grey faceted cones & smooth green headland mound | Instanced hexagonal basalt shafts, stepped ledges, chipped capitals, sparse olive cliff moss (`#515a25`), rounded wet shoreline boulders at near/mid/far scale |
| **Ocean Water** | Flat translucent cyan plane with zero foam or reflection | Six moving swells + ripples displaced in TSL; deep teal-slate body darker than the sky; Fresnel reflection; sun-glint path anchored to real sun bearing |
| **Shoreline Foam** | None — hard clipping polygon line where water meets land | Fragment shader compares animated water height against exact seabed height to draw frothy white breaking foam bands (`#bbc2cc`) and draining lace over wet sand |
| **Sky & Atmosphere** | Flat pale grey linear fog wash | Sun-bearing atmospheric sky dome, under-lit cloud shelves, low-sun glare, aerial perspective fading far sea-stack bases first, storm-blue twilight (`#1a2b4a`–`#2d4266`) |
| **Shadows & Contrast** | Even flat ambient wash, untinted dull grey shadows | One directional sun driving cascaded shadows tinted by the sky hue; subtle indigo-blue shadow lift; highlight roll-off through ACES Filmic |
| **Lighthouse & Beam** | Plain white cylinder + red cone roof | Tapered masonry ribs, corbelled gallery, iron rail balusters, glazed lantern mullions, Fresnel lens core, copper cupola, keeper's cottage with glowing amber windows (`#ffbe6b`), depth-aware volumetric mist beam + synced headland spot spill |
| **Secondary Motion** | Static scene | Wind-swaying cliff grass, ballistic sea spray fading softly against rock/wave depth, two gull flocks banking and flapping on independent phases |
| **Post-Processing** | Raw linear render | 4× MSAA, HDR bloom capped strictly on real light emitters (sun core, Fresnel lens, warm windows), ACES Filmic tone mapping, light display-space color grade |

## Why This Matters for AI 3D Prompting

When you give a strong model (`GPT-6.3 Astra persistent` or `Claude Opus 5.6 max`) a vague one-line request ("make a volcanic coast with a lighthouse"), it optimizes for safe geometry completion: smooth mounds, flat blue planes, and neutral ambient fill.

When you lock **real photo observations, ground-level framing, exact surface color ranges, single-sun lighting, and a real-browser visual check**, the exact same model builds cinema-grade WebGPU shaders without a single downloaded asset.

Grab the complete 24-module studio — including the full interactive Before/After comparator, calibrated Lighting Director, self-critique prompts, audit scripts, and 14 open-source 3D repos — at **[phoscult.ai/3d](https://phoscult.ai/3d)**.
