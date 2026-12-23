// Four camera paths shared by keyboard, touch, the live cut and deterministic takes.
import * as THREE from 'three/webgpu';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { VIEWS, CAMERAS, heightAt } from '../world.js';
import { clamp, lerp, smoothstep } from './core.js';

export function createDirector(camera, canvas, state, onChange) {
  const orbit=new OrbitControls(camera,canvas);
  orbit.enablePan=false;
  orbit.minDistance=5;
  orbit.maxDistance=140;
  orbit.maxPolarAngle=Math.PI*.76;
  orbit.rotateSpeed=.32;
  const keys=new Set(), forward=new THREE.Vector3(), right=new THREE.Vector3();
  const start=new THREE.Vector3(), end=new THREE.Vector3();
  let elapsed=0, turn=0;
  let verticalFov=camera.fov;
  function fit(){
    // Hold enough horizontal field to keep both the beacon and sun on narrow screens.
    const extra=Math.max(1,1.26/camera.aspect);
    camera.fov=Math.min(113,Math.atan(Math.tan(verticalFov*Math.PI/360)*extra)*360/Math.PI);
    camera.updateProjectionMatrix();
  }
  function place(name, amount=0) {
    const v=VIEWS[name], f=clamp(amount,0,1);
    camera.position.lerpVectors(start.fromArray(v.position),end.fromArray(v.end || v.position),f);
    orbit.target.lerpVectors(start.fromArray(v.target),end.fromArray(v.aim || v.target),f);
    verticalFov=lerp(v.fov,v.endFov ?? v.fov,f);
    fit();
    camera.lookAt(orbit.target);
    state.cam=name;
    state.progress=f;
  }
  function select(name, setHour=true) {
    if(!Object.hasOwn(VIEWS,name))return;
    state.auto=false;
    if(setHour)state.time=VIEWS[name].time;
    place(name);
    onChange();
  }
  function tour(value){
    state.auto=value;
    turn=Math.max(0,CAMERAS.indexOf(state.cam));
    elapsed=state.progress*8;
    onChange();
  }
  const motionKeys=['KeyW','KeyS','KeyA','KeyD'];
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
    if(motionKeys.includes(e.code)){keys.add(e.code);tour(false)}
    if(e.key>='1'&&e.key<='4'&&e.key.length===1)select(CAMERAS[Number(e.key)-1]);
    if(e.code==='KeyC')tour(!state.auto);
    if(e.code==='KeyB'){state.wipe=state.wipe>.5?0:1;onChange()}
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  addEventListener('blur',()=>keys.clear());
  orbit.addEventListener('start',()=>tour(false));
  // Shift-drag, or grab the existing divider, to adjust a live comparison.
  let drag=null;
  function compare(e){
    state.wipe=clamp(e.clientX/innerWidth,0,1);
    onChange();
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!(e.shiftKey || state.wipe>0 && state.wipe<1 && Math.abs(e.clientX-innerWidth*state.wipe)<18))return;
    e.stopImmediatePropagation();
    drag=e.pointerId;
    canvas.setPointerCapture(drag);
    compare(e);
  },true);
  canvas.addEventListener('pointermove',e=>{ if(e.pointerId===drag)compare(e) });
  canvas.addEventListener('lostpointercapture',()=>{drag=null});
  function update(dt) {
    if(state.auto){
      elapsed+=dt;
      if(elapsed>=8){elapsed-=8; turn=(turn+1)%CAMERAS.length}
      const next=CAMERAS[turn];
      place(next,smoothstep(0,8,elapsed));
      const times=[.04,.105,.2,.96,1];
      state.time=lerp(times[turn],times[turn+1],smoothstep(0,8,elapsed));
      onChange();
      return;
    }
    if(keys.size){
      camera.getWorldDirection(forward);
      forward.y=0;
      forward.normalize();
      right.crossVectors(forward,camera.up);
      const delta=forward.multiplyScalar((keys.has('KeyW')-keys.has('KeyS'))*dt*5.5)
        .addScaledVector(right,(keys.has('KeyD')-keys.has('KeyA'))*dt*5.5);
      camera.position.add(delta);
      orbit.target.add(delta);
    }
    const p=camera.position;
    p.y=Math.max(p.y,Math.max(0,heightAt(p.x,p.z))+.72);
    orbit.update();
  }
  return {place,select,tour,update,fit};
}
