// Renderer and post: WebGPU on the discrete GPU, 4x MSAA, ACES tone mapping, bloom only on real light, and
// a light colour grade applied after tone mapping. Fog lives in the atmosphere (scene.fogNode), not here.
// MIT. From The Golden Line (sonnet-next), generalised.
import * as THREE from 'three/webgpu';
import {
  pass, uniform, vec3, vec4, float, luminance, smoothstep, mix, min, max, renderOutput, Fn, pow,
  output, mrt, screenUV, screenSize, step, abs, select,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

// Above this many pixels the ratio is trimmed (never below 1) to hold 60 fps on a mid-range GPU.
const PIXEL_BUDGET = 2560 * 1440;

/**
 * Creates the WebGPU renderer and refuses to run on anything else: a silent WebGL2 fallback looks different
 * and runs slower, so it is reported as an error instead. Logs the adapter once.
 */
export async function createRenderer({ trackTimestamp = false, exposure = 1 } = {}) {
  if (!navigator.gpu) throw new Error('WebGPU unavailable');
  const renderer = new THREE.WebGPURenderer({ antialias: false, powerPreference: 'high-performance', trackTimestamp });
  await renderer.init();
  if (renderer.backend.isWebGPUBackend !== true) {
    renderer.dispose();
    throw new Error('WebGPU is not available: three.js fell back to WebGL2.');
  }
  const info = renderer.backend.device?.adapterInfo;
  if (info?.isFallbackAdapter || /swiftshader|llvmpipe|software/i.test(info?.description || '')) {
    renderer.dispose();
    throw new Error('Hardware WebGPU is required');
  }
  console.log(`[gpu] adapter ${info?.vendor ?? 'unknown'} ${info?.architecture ?? ''} ${info?.description ?? ''}`.trim());
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  return renderer;
}

/** Device pixel ratio capped at 2, trimmed toward 1 on very large windows, never below 1. */
export function pixelRatioFor(width, height) {
  const wanted = Math.min(window.devicePixelRatio || 1, 2);
  const budget = Math.sqrt(PIXEL_BUDGET / Math.max(1, width * height));
  return Math.max(1, Math.min(wanted, budget));
}

/** Keeps renderer and camera matched to the window. Returns the resize function. */
export function fitToWindow(renderer, camera, onResize) {
  const resize = () => {
    renderer.setPixelRatio(pixelRatioFor(innerWidth, innerHeight));
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    onResize?.();
  };
  addEventListener('resize', resize);
  resize();
  return resize;
}

// The second colour target receives the sun core, lamp and window pixels only.
const BLOOM = { strength: .32, radius: .46, threshold: .55 };
// The grade is gentle by design. It finishes a picture that is already right; it cannot rescue a wrong one.
const GRADE = {
  saturation: 1.0,     // 1 = unchanged
  contrast: 1.0,       // around mid grey, in display space
  lift: [0, 0, 0],     // added to the shadows (try a little blue: [0.004, 0.008, 0.02])
  gain: [1, 1, 1],     // multiplies the highlights (try a little warmth: [1.02, 1.0, 0.97])
};

/**
 * The post chain: scene (4x MSAA) → bloom on light sources → tone mapping and sRGB → colour grade.
 * Everything is a uniform, so it can be tuned live (`post.grade.saturation.value = 0.95`).
 */
export function createPost({ renderer, scene, simple, camera, volume, bloom: bloomOptions = {}, grade: gradeOptions = {} }) {
  const pipeline = new THREE.RenderPipeline(renderer);
  const scenePass = pass(scene, camera, { samples: 4 });
  const source = Fn(builder => {
    const mask = builder.material.userData.bloom;
    return mask ? vec4(output.rgb.mul(mask),1) : vec4(0);
  })();
  scenePass.setMRT(mrt({output, light:source}).setBlendMode('light',new THREE.BlendMode(THREE.MaterialBlending)));
  const color = scenePass.getTextureNode('output');
  const lights = scenePass.getTextureNode('light');
  // Soft particles share visible scene depth, but blend once per pixel. This avoids
  // rounding overlap in the hardware resolve of a multisampled transparent layer.
  const sprayScene = new THREE.Scene();
  sprayScene.fogNode = scene.fogNode;
  const sprayPass = pass(sprayScene,camera,{samples:0,depthBuffer:false});
  const spray = sprayPass.getTextureNode('output');
  const defaultPass = pass(simple,camera,{samples:4});
  const basic = renderOutput(defaultPass.getTextureNode('output'),THREE.NoToneMapping,THREE.SRGBColorSpace);
  const cut = uniform(1);
  const divider = uniform(0);
  const rest = { ...BLOOM, ...bloomOptions };
  const glow = bloom(lights, rest.strength, rest.radius, rest.threshold);   // threshold is linear HDR
  // Caps how much one pixel may give to the bloom, so a few white-hot pixels never blossom into discs.
  const cap = uniform(rest.cap ?? 8);
  glow.highPassFn = ({ input, threshold, smoothWidth }) => {
    const v = luminance(input.rgb);
    const keep = min(float(1), cap.div(max(v, 1e-4)));
    return mix(vec4(0), vec4(input.rgb.mul(keep), input.a), smoothstep(threshold, threshold.add(smoothWidth), v));
  };

  const g = { ...GRADE, ...gradeOptions };
  const grade = {
    saturation: uniform(g.saturation),
    contrast: uniform(g.contrast),
    lift: uniform(new THREE.Vector3(...g.lift)),
    gain: uniform(new THREE.Vector3(...g.gain)),
  };
  // Tone map first, then grade in display space, the way a colourist works on a finished image.
  const air = volume ? volume(scenePass.getViewZNode()) : vec3(0);
  const coast = color.rgb.mul(spray.a.oneMinus()).add(spray.rgb);
  const mapped = renderOutput(vec4(coast.add(glow.rgb).add(air),1));
  const graded = Fn(() => {
    const c = mapped.rgb.toVar();
    const shadows = pow(float(1).sub(luminance(c)).clamp(0, 1), 2);
    c.assign(c.mul(mix(vec3(1), vec3(grade.gain), luminance(c).clamp(0, 1))).add(vec3(grade.lift).mul(shadows)));
    c.assign(c.sub(0.5).mul(grade.contrast).add(0.5));
    c.assign(mix(vec3(luminance(c)), c, grade.saturation));
    return vec4(c.max(0), mapped.a);
  })();
  pipeline.outputColorTransform = false;
  // Pixel centres on the left of the cut belong to the director. Both passes
  // have the full viewport and the same camera, including subpixel projection.
  const x = screenUV.x.mul(screenSize.x);
  const edge = cut.mul(screenSize.x).round();
  const seam = step(abs(x.sub(edge).sub(.5)),.49).mul(divider);
  pipeline.outputNode = vec4(mix(select(x.lessThan(edge),graded.xyz,basic.xyz),vec3(1),seam),1);

  return {
    scenePass, defaultPass, sprayPass, grade,
    render(wipe, line=true) {
      cut.value = wipe;
      divider.value = line && wipe>0 && wipe<1 ? .97 : 0;
      pipeline.render();
    }
  };
}
