import * as THREE from 'three/webgpu';
import { createRenderer, createPost, fitToWindow } from './lib/renderer.js';
import { createNoiseTextures } from './lib/noise-textures.js';
import { createAtmosphere } from './lib/atmosphere.js';
import { createLighting } from './lib/lighting.js';
import { createTimeOfDay } from './lib/timeofday.js';
import { createLife } from './life.js';
import { createBeam } from './beam.js';
import { createStation } from './lighthouse.js';
import { createGeology } from './geology.js';
import { plantCape } from './props.js';
import { createOcean } from './ocean.js';
import { createTerrain } from './lib/terrain.js';
import { createDirector } from './lib/director.js';
import { installWorldTaste } from './lib/world-taste-hook.js';
import { g, LAYER } from './lib/globals.js';
import { saturate, smoothstep } from './lib/core.js';
import { SUN_AZIMUTH, VIEWS, CAMERAS, makeDefault } from './world.js';

const query=new URLSearchParams(location.search);
const embed=query.get('embed')==='1', hud=query.get('hud')!=='0';
const $=id=>document.getElementById(id);
document.body.classList.toggle('embed',embed);
const cam=Object.hasOwn(VIEWS,query.get('cam')) ? query.get('cam') : 'hero';
const state={
  cam, progress:0, seconds:0, speed:1, auto:false, beam:true, beamAngle:null, labels:0,
  time:query.has('time') ? saturate(Number(query.get('time'))||0) : VIEWS[cam].time,
  wipe:query.get('mode')==='default'?0:1,
  capture:query.get('capture')==='1'
};
function fallback(error){
  console.warn('[world] unavailable',error.message);
  $('stage').replaceChildren();
  $('loading').hidden=$('hud').hidden=$('labels').hidden=true;
  const card=$('fallback');
  card.hidden=false;
  if(embed && !$('postcards').childElementCount){
    for(const [name,alt] of [['golden','Coast at sunset'],['bluehour','Lighthouse in blue hour']]){
      const img=new Image();
      img.alt=alt;
      img.onload=()=>{ $('postcards').hidden=false; card.querySelector('svg').setAttribute('hidden','') };
      img.onerror=()=>img.remove();
      img.src='/3d/media/after_'+name+'.webp';
      $('postcards').appendChild(img);
    }
  }
  return {webgpu:false,reason:error.message};
}

function syncHUD(){
  const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on));
  for(const button of document.querySelectorAll('[data-camera]')) pressed(button,state.cam===button.dataset.camera);
  for(const button of document.querySelectorAll('[data-mode]')) pressed(button,state.wipe===(button.dataset.mode==='director'?1:0));
  $('hour').value=state.time;
  pressed($('beam'),state.beam);
  pressed($('tour'),state.auto);
}
function labels(){
  const el=$('labels');
  const fade=smoothstep(2.4,2.2,state.seconds)*state.labels;
  el.hidden=!fade;
  if(el.hidden)return;
  el.style.opacity=fade;
  $('intro').style.opacity=smoothstep(.04,0,state.wipe);
  $('before').style.opacity=smoothstep(.01,.08,state.wipe)*smoothstep(.825,.755,state.wipe);
  $('after').style.opacity=smoothstep(.22,.29,state.wipe);
}

async function start(){
  const started=performance.now();
  const renderer=await createRenderer();
  $('stage').appendChild(renderer.domElement);
  const scene=new THREE.Scene(), simple=makeDefault();
  const camera=new THREE.PerspectiveCamera(48,1,.08,3600);
  camera.layers.enable(LAYER.NO_REFLECT);
  const director=createDirector(camera,renderer.domElement,state,syncHUD);
  director.place(state.cam);
  fitToWindow(renderer,camera,director.fit);
  const textures=createNoiseTextures();
  const seconds=g(0);
  const atmosphere=createAtmosphere({renderer,scene,textures,sunAzimuth:SUN_AZIMUTH,haze:15});
  const light=createLighting(scene,atmosphere);
  const tod=createTimeOfDay({start:state.time});
  const context={scene,camera,textures,seconds,atmosphere};
  const land=createTerrain(context);
  createOcean(context,land);
  const wind=plantCape(context,land.userData.heightAt);
  createGeology(context,land);
  const station=createStation(context);
  const beam=createBeam(context);
  const post=createPost({renderer,scene,simple,camera,volume:beam.volume,grade:{saturation:1.02,contrast:1.025,lift:[.008,.013,.024],gain:[1.012,1,.988]}});
  const life=createLife(context,post);
  const queue=renderer.backend.device.queue;
  renderer.info.autoReset=false;
  function update(){
    seconds.value=state.seconds;
    tod.set(state.time);
    const p=tod.params;
    atmosphere.apply(p);
    light(p);
    wind();
    station();
    life();
    renderer.toneMappingExposure=p.exposure;
    atmosphere.update(state.seconds,p);
    camera.updateMatrixWorld();
    beam.update(state);
  }
  function step(dt=0){
    renderer.info.reset();
    state.seconds+=dt;
    if(state.labels)labels();
    if(!state.capture)director.update(dt);
    update();
    post.render(state.wipe);
  }
  function capture(input={}){
    if(!state.capture){
      state.auto=false;
      state.seconds=0;
      state.capture=true;
    }
    if(input.mode!=null)state.wipe=input.mode==='default'?0:1;
    if(input.wipe!=null)state.wipe=saturate(input.wipe);
    if(input.time!=null)state.time=saturate(input.time);
    if(input.seconds!=null)state.seconds=input.seconds;
    if('beamAngle' in input)state.beamAngle=input.beamAngle;
    if('beam' in input)state.beam=input.beam;
    state.labels=input.showLabels===true?1:saturate(Number(input.showLabels)||0);
    const name=typeof input.camIndex==='number'?CAMERAS[input.camIndex]:input.camIndex;
    if(name!=null || input.camProgress!=null) director.place(name??state.cam,input.camProgress??0);
    if(!state.labels)$('labels').hidden=true;
    if(hud)syncHUD();
  }
  window.__setCaptureState=capture;
  window.__stepFrame=async (dt=0)=>{
    if(!state.capture)capture();
    step(dt);
    await queue.onSubmittedWorkDone();
  };
  installWorldTaste({
    ready:window.__worldReady,
    cameras:{...Object.fromEntries(CAMERAS.map(name=>[name,VIEWS[name]])),motion:VIEWS.motion},
    setView:(_,name)=>{
      director.select(name,!query.has('time'));
      if(state.capture)step(0);
    },
    setTimeScale:s=>{state.speed=s}
  });
  Object.assign(window.__worldTaste,{
    scene,camera,renderer,state,post,
    setTime:t=>{state.time=saturate(t);syncHUD()},
    stats:()=>({drawCalls:renderer.info.render.drawCalls,triangles:renderer.info.render.triangles})
  });

  for(const btn of document.querySelectorAll('[data-mode]'))btn.onclick=()=>{state.wipe=btn.dataset.mode==='director'?1:0;syncHUD()};
  for(const btn of document.querySelectorAll('[data-camera]'))btn.onclick=()=>director.select(btn.dataset.camera);
  $('hour').oninput=e=>{state.time=Number(e.target.value);director.tour(false)};
  $('beam').onclick=()=>{state.beam=!state.beam;syncHUD()};
  $('tour').onclick=()=>director.tour(!state.auto);
  if(query.get('director')==='1')director.tour(true);

  update();
  await post.scenePass.compileAsync(renderer);
  await post.defaultPass.compileAsync(renderer);
  await post.sprayPass.compileAsync(renderer);
  step(0);
  await queue.onSubmittedWorkDone();
  await new Promise(resolve=>requestAnimationFrame(resolve));
  $('loading').hidden=true;
  $('hud').hidden=!hud;
  syncHUD();
  let last=performance.now();
  function loop(now){
    if(!state.capture)step(Math.min(.05,Math.max(0,(now-last)/1000))*state.speed);
    last=now;
  }
  renderer.onDeviceLost=info=>{
    renderer.setAnimationLoop(null);
    fallback(new Error(info.message || 'WebGPU device lost'));
  };
  if(!state.capture)renderer.setAnimationLoop(loop);
  const ms=Math.round(performance.now()-started);
  console.log('[world] ready in '+ms+' ms');
  return {webgpu:true,ms};
}
window.__worldReady=start().catch(fallback);
