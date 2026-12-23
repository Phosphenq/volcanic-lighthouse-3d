// One low sun. The same compact shadow frustum covers the swash, sea stacks and cape from every shot.
import * as THREE from 'three/webgpu';
import { LAYER } from './globals.js';

export function createLighting(scene, atmosphere) {
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.target.position.set(1,7,-4);
  sun.shadow.mapSize.set(4096,2048);
  Object.assign(sun.shadow.camera,{ left:-57, right:57, bottom:-23, top:30, near:2, far:225 });
  sun.shadow.camera.layers.enable(LAYER.NO_REFLECT);
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = .018;
  sun.shadow.bias = -.000065;
  sun.shadow.radius = 1.7;
  sun.shadow.autoUpdate = false;
  const fill = new THREE.HemisphereLight();
  scene.add(sun,sun.target,fill);
  let previous;
  return function light(p) {
    sun.position.copy(sun.target.position).addScaledVector(atmosphere.uniforms.lightDir.value,114);
    sun.color.copy(p.sunColor);
    sun.intensity = p.sunIntensity;
    fill.color.copy(p.hemiSky);
    fill.groundColor.copy(p.hemiGround);
    fill.intensity = p.hemiIntensity;
    scene.environmentIntensity = .68;
    if (p.sunElevation !== previous) sun.shadow.needsUpdate = true;
    previous = p.sunElevation;
  };
}
