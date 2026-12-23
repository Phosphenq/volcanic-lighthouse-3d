// Time of day as one continuous track of keys. Every value that depends on the hour lives in the keys, so the
// sun, sky, haze, fill light, exposure and lamps always agree. t runs 0..1 across the keys.
// Golden coast to storm light. MIT. From The Golden Line (sonnet-next).
import * as THREE from 'three/webgpu';
import { clamp, lerp, smoothstep } from './core.js';

export const COLOR_KEYS = [
  'sunColor', 'skyZenith', 'skyMid', 'skyHorizonSun', 'skyHorizonAway', 'skyGlow',
  'fogSun', 'fogAway', 'hemiSky', 'hemiGround', 'cloudLit', 'cloudShade',
];

// All colours are sRGB and get converted to linear light before interpolation.
export const COAST = [
  {
    t:0, sunElevation:6, sunIntensity:3.2, hemiIntensity:.5, groundFill:.76,
    fogDensity:.00125, valleyDensity:.00185, exposure:.85, lamps:0, cloudAmount:.535, glow:1, stars:0,
    sunColor:0xffbf7a, skyZenith:0x586884, skyMid:0xad9690, skyHorizonSun:0xffc48a, skyHorizonAway:0xc2b0ad, skyGlow:0xffac55,
    fogSun:0xd6b18f, fogAway:0xa1abba, hemiSky:0xa9c4e8, hemiGround:0x5a4636, cloudLit:0xffc17f, cloudShade:0x5c5766,
  },
  {
    t:.25, sunElevation:3.2, sunIntensity:2.86, hemiIntensity:.86, groundFill:.72,
    fogDensity:.00142, valleyDensity:.0023, exposure:.94, lamps:0, cloudAmount:.51, glow:1.04, stars:0,
    sunColor:0xff9e52, skyZenith:0x4a587b, skyMid:0xa27b86, skyHorizonSun:0xffab68, skyHorizonAway:0xb28b95, skyGlow:0xff8939,
    fogSun:0xcd956b, fogAway:0x888198, hemiSky:0x9db0d0, hemiGround:0x63483b, cloudLit:0xff9c6a, cloudShade:0x514b63,
  },
  {
    t:.5, sunElevation:-.65, sunIntensity:.57, hemiIntensity:1.83, groundFill:.96,
    fogDensity:.0017, valleyDensity:.0028, exposure:1.12, lamps:.48, cloudAmount:.56, glow:.66, stars:0,
    sunColor:0xff7752, skyZenith:0x243256, skyMid:0x565373, skyHorizonSun:0xf88152, skyHorizonAway:0x846680, skyGlow:0xff522b,
    fogSun:0xbf6557, fogAway:0x635e83, hemiSky:0x808bb7, hemiGround:0x3f3c51, cloudLit:0xef765a, cloudShade:0x353853,
  },
  {
    t:.73, sunElevation:-3.8, sunIntensity:.32, hemiIntensity:2.1, groundFill:1,
    fogDensity:.0021, valleyDensity:.0036, exposure:1.27, lamps:1, cloudAmount:.66, glow:.32, stars:0,
    sunColor:0xb5b7df, skyZenith:0x192a4a, skyMid:0x3b5076, skyHorizonSun:0xc67c68, skyHorizonAway:0x556482, skyGlow:0xc4745a,
    fogSun:0x967889, fogAway:0x435673, hemiSky:0x6a83b1, hemiGround:0x313347, cloudLit:0x92768a, cloudShade:0x273753,
  },
  {
    t:1, sunElevation:-6.6, sunIntensity:.44, hemiIntensity:2.35, groundFill:1,
    fogDensity:.0028, valleyDensity:.0044, exposure:1.4, lamps:1, cloudAmount:.74, glow:.16, stars:0,
    sunColor:0xacc7ef, skyZenith:0x1a2b4a, skyMid:0x2d4266, skyHorizonSun:0x7d92ac, skyHorizonAway:0x526783, skyGlow:0x7798be,
    fogSun:0x748eac, fogAway:0x4e6284, hemiSky:0x839bbd, hemiGround:0x363c4d, cloudLit:0x8c9fb4, cloudShade:0x192a42,
  }
];

/**
 * @param keys      the track (default COAST)
 * @param start     t at load
 * @param duration  seconds to run from t=0 to t=1; 0 holds the hour still (the default: a world for stills)
 * @param loop      wrap back to 0 at the end instead of holding night
 */
export function createTimeOfDay({ keys = COAST, start = 0.1, duration = 0, loop = false } = {}) {
  const numberKeys = Object.keys(keys[0]).filter((k) => k !== 't' && !COLOR_KEYS.includes(k));
  const linear = keys.map((k) => {
    const out = { ...k };
    for (const name of COLOR_KEYS) out[name] = new THREE.Color(k[name]); // THREE.Color stores linear RGB
    return out;
  });
  const state = { t: start, params: {} };
  for (const name of COLOR_KEYS) state.params[name] = new THREE.Color();

  function evaluate(t) {
    const v = clamp(t, 0, 1);
    let i = 0;
    while (i < linear.length - 2 && v > linear[i + 1].t) i++;
    const a = linear[i], b = linear[i + 1];
    const f = clamp((v - a.t) / (b.t - a.t), 0, 1);
    const eased = lerp(f, smoothstep(0, 1, f), 0.35);   // mostly linear, softened at the keys
    for (const name of numberKeys) state.params[name] = lerp(a[name], b[name], eased);
    for (const name of COLOR_KEYS) state.params[name].copy(a[name]).lerp(b[name], eased);
    state.params.t = v;
  }
  evaluate(start);

  return {
    /** The live values: sunElevation, sunIntensity, exposure, lamps, sunColor, skyZenith, fogSun, ... */
    params: state.params,
    get t() { return state.t; },
    set(t) { state.t = clamp(t, 0, 1); evaluate(state.t); },
    duration,
    update(dt) {
      if (!this.duration) return;
      state.t += dt / this.duration;
      if (state.t > 1) state.t = loop ? state.t % 1 : 1;
      evaluate(state.t);
    },
  };
}
