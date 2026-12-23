# 03 · 20-Point Real-Browser Visual Audit Checklist

Never ship a procedural 3D world from reading code alone. Render every camera on real GPU hardware, inspect side-by-side against real photographs (`refs/CREDITS.md`), check moving parts at **0.25× slow motion**, and run up to two focused fix rounds per system.

## Light (1–5)
1. One clear sun/key direction — every shadow, water glint, and fog tint agrees with it.
2. Zero untinted grey or crushed `#000000` shadows; shaded rock carries the sky hue.
3. Dusk/storm sky still reads as luminous slate-blue (`#1a2b4a`–`#2d4266`), never a black rectangle.
4. Bloom is capped strictly on real light sources (sun core, Fresnel lens, cottage windows) with zero white blowouts.
5. Ambient/hemisphere fill never washes out contrast across cliffs or cobbles.

## Color & Atmosphere (6–9)
6. Wet volcanic sand is noticeably darker and glossier than dry upper sand without clipping to pure black.
7. Far sea stacks and headland ridges lose contrast and fade into sky-matched coastal haze (feet first).
8. Moss stays sparse on basalt shelves in natural olive hues — never radioactive uniform green.
9. Saturation is concentrated in the warm sun path / lighthouse beam, not blasted everywhere.

## Surfaces & Geometry (10–13)
10. Zero visible repeating ground tiling across sand or rock faces.
11. Ocean water shows depth tint, sky reflection, wave crests, and shoreline foam hugging real sand elevation.
12. Distinct roughness contrast between wet boulders, frothy surf, dry sand, painted masonry, and copper dome.
13. Near / mid / far scale contrast clearly separates foreground cobbles from mid-distance stacks and distant cliffs.

## Placement & Grounding (14–16)
14. Zero floating or buried instances — sample triangle heights (`60,793` placed objects checked, `0` detached).
15. Basalt columns, rocks, and grass sit in irregular geological clumps rather than grids.
16. Grass never spawns underwater, and cliff tufts stay anchored at their roots.

## Motion & Frame Hygiene (17–20)
17. Waves, spray arcs, drifting mist, grass gusts, gulls, and the rotating lighthouse beam hold up smoothly at `0.25×` speed (`window.__worldTaste.setTimeScale(0.25)`).
18. Hero camera sits near ground level with clear sky margin above the lighthouse tower.
19. Zero HUD chrome, debug readouts, FPS counters, `Fig. N`, or watermarks during `?hud=0` capture.
20. Full-resolution GPU WebGPU rendering (no silent WebGL2 downgrade, no downscaled main pass).

## Full 24-Module AI 3D Studio

Explore this world live in your browser and unlock the full open toolkit at **[phoscult.ai/3d](https://phoscult.ai/3d)**:
- 6 full prompt systems (self-critique director for GPT-6.3 Astra & Claude Opus 5.6, Blender 5.2.3 LTS Cycles MCP pipeline, dual-model `AGENTS.md` / `CLAUDE.md` guardrails)
- 6 working code & audit scripts (`world_audit.py`, `blender_cycles_audit.py`, `webgpu_cinema_post.js`, `tod_lighting_rig.json`, `record_60fps_x.ps1`, repo quickstart)
- 14 verified open-source 3D MCPs, engines, AI mesh generators & CAD tools (`340K+ ★` combined)
