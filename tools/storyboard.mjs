import { smoothstep } from '../src/lib/core.js';

export const fps = 60;
export const frames = 930;
const ease = t => t * .57 + smoothstep(0, 1, t) * .43;

// Evaluate by integer frame. Frame zero samples the first 1/60 s of simulation.
// The lamp has the same angular speed on both sides of each camera cut.
export function shot(i) {
  const wipe = smoothstep(48, 131, i);
  const state = {
    mode: i < 48 ? 'default' : 'director', wipe, showLabels: i < 144,
    seconds: i / fps, time: .05, camIndex: 0, camProgress: 0,
    beamAngle: -.73 + (i - 750) * .47 / fps
  };
  if (i < 132) return state;
  if (i < 360) {
    const t = smoothstep(132, 359, i);
    return { ...state, camProgress: t, time: .05 + t * .09 };
  }
  if (i < 630) {
    const t = ease((i - 360) / 269);
    return { ...state, camIndex: 2, camProgress: t, time: .14 * (1 - t) + .95 * t - .18 * t * (1 - t) };
  }
  if (i < 870) {
    const t = ease((i - 630) / 239);
    return { ...state, camIndex: 3, camProgress: t, time: .95 + t * .05 };
  }
  return { ...state, camIndex: 'wide', time: 1 };
}

export const stills = {
  before_hero: { ...shot(132), mode: 'default', wipe: 0, showLabels: false },
  after_golden: { ...shot(132), showLabels: false },
  after_bluehour: { ...shot(132), time: 1, beamAngle: -.50, showLabels: false }
};
