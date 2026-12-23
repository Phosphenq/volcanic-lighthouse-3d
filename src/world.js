// Coordinates are in metres. The coast faces -X. Both worlds and both surfaces use this height field.
import * as THREE from 'three/webgpu';
import { createNoise, lerp, smoothstep as ss } from './lib/core.js';

export const noise = createNoise(947);
export const SUN_AZIMUTH = -Math.PI + 0.428;
export const TOWER = { x: 12, z: -30, y: 11.6, lens: 15.92, height: 19.13 };
export const HOUSE = { x: 20.5, z: -27.5, y: 11.24 };
export const STACKS = [
  // centre X/Z, footprint radii, peak height, lateral lean, seed
  [-31.5,-10, 6.35,5.1,14.4,1.85,11], [-40,-12, 4.1,4.0,6.1,-.8,18],
  [-21.1,-38, 4.65,4.1,11.6,-.62,33], [-13.7,-39, 2.2,2.1,8.85,-0.14,45],
  [-38,-134, 11.6,6.1,7.3,1.3,51], [-49,-139, 4.3,3.8,4.85,-0.3,67],
  [-4.6,-22, 2.9,2.3,4.5,-0.4,71], [-8.7,-23, 1.65,1.45,2.05,0.4,76],
  [-18,8, 2.5,1.45,1.45,-0.3,81], [-20.4,7, 1.15,1.05,0.82,0.25,85],
];

export function shoreline(z) {
  return 1.3 + .095 * (36-z) + .98*Math.sin((z-35)*.178) + .55*Math.sin((z-36)*.39)
    + .2*noise.noise1(z*.16, 8);
}

export function headland(x,z) {
  const rim = 13.45 - Math.hypot((x-16)*.79, z+30);
  const mainland = Math.min(x - (25 + 4*Math.sin(z*.097)), 61 + z, 35-z*.45);
  return Math.max(rim, mainland) + noise.fbm(x*.085,z*.085,4)*2.65 + noise.fbm(x*.36,z*.36,3)*.65;
}

export function heightAt(x,z) {
  let bed=coastHeight(x,z);
  if(x>1 || z>14 || x< -80 || z< -155)return bed;
  // Each rock group rises from a shallow submerged reef, including its outlying scree.
  for(const [cx,cz,rx,rz] of STACKS){
    const dx=Math.abs(x-cx)/(rx+1.5);
    if(dx>2.25)continue;
    const d=Math.hypot(dx,(z-cz)/(rz+1.5));
    if(d<2.25)bed=Math.max(bed,-.64-.34*d-ss(1.13,2.25,d)*15.36);
  }
  return bed;
}

function coastHeight(x,z) {
  // Three receding shelves, eroded on a broader scale as the grid opens out.
  // Fade each edge below mean sea level so no seam is visible on the shelf.
  const extent=Math.max(x,-z,z);
  if (x < -105) return -16;
  let distant = -16;
  if (extent > 58){
    const scale=1+Math.max(0,extent-160)*.007;
    const wear=noise.fbm(x/113,z/124,4)*10/scale;
    const north = Math.min(-z-114 + wear*1.6, x+42 + wear*2.7 + z*.095);
    const shelf = Math.max(north, x-70+wear, Math.min(z-104,x+42+wear));
    const hills = 11 + 12*noise.fbm(x*.009,z*.011,3) + ss(160,380,extent)*(23+wear*1.7)
      + 4*noise.ridged(x/72,z/75,3)/scale;
    distant=lerp(-16,hills,ss(-32,40,shelf+wear));
    distant=lerp(-16,distant,ss(-105,-78,x));
    if(extent>=88)return distant;
  }
  const across = x-shoreline(z);
  const beach = across*.095 + .036*noise.fbm(x*.29,z*.23,3)
    + Math.min(0,across+5)*.24 + ss(2,22,across)*(.76*noise.fbm(x*.13,z*.13)+.6);
  if(x < -9) return lerp(Math.max(-16,beach),distant,ss(49,87,extent));
  const edge = headland(x,z);
  const slab = 11.34 + 1.62*noise.fbm(x*.077,z*.077,4) + .26*noise.fbm(x*.31,z*.31,3)
    + ss(23,69,x)*(12 + 15*noise.fbm(x*.033,z*.033)) + ss(1,9,edge)*.45;
  let cape = lerp(Math.max(-16,beach),slab,ss(-3.15,2.7,edge));
  cape = lerp(cape,TOWER.y,ss(6,3,Math.hypot(x-TOWER.x,z-TOWER.z)));
  cape = lerp(cape,HOUSE.y,ss(6,4.3,Math.hypot(x-HOUSE.x,z-HOUSE.z)));
  const coast = Math.max(-16,beach,cape);
  return lerp(coast,distant,ss(49,87,extent));
}

export const pathZ = x => -24.4 + .67*Math.sin((x-11.4)*.36) - Math.max(0,14-x)*1.3;

function axis(a,b,step) {
  const values = [];
  for(let i=0; i<=Math.round((b-a)/step); i++) values.push(a+i*step);
  for(const sign of [-1,1]){
    let pos = sign<0 ? a : b;
    for(let distance=step; Math.abs(pos)<2100; distance*=1.082){
      pos += distance*sign;
      if(sign<0) values.unshift(pos); else values.push(pos);
    }
  }
  return values;
}

// Matching triangulation makes the signed water/bed gap exact even across a moving crest.
export function grid(step=.16) {
  const xs=axis(-46,46,step), zs=axis(-62,44,step), w=xs.length;
  const n=w*zs.length, positions=new Float32Array(n*3), bed=new Float32Array(n);
  const indices=new Uint32Array((w-1)*(zs.length-1)*6);
  let k=0;
  for(let j=0; j<zs.length; j++){
    const z=zs[j];
    for(let i=0; i<w; i++){
      const x=xs[i], a=j*w+i;
      const y=heightAt(x,z);
      positions[a*3]=x; positions[a*3+1]=bed[a]=y; positions[a*3+2]=z;
      if(i+1<w && j+1<zs.length){
        indices[k++]=a; indices[k++]=a+w; indices[k++]=a+1;
        indices[k++]=a+1; indices[k++]=a+w; indices[k++]=a+w+1;
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setIndex(new THREE.BufferAttribute(indices,1));
  geo.setAttribute('position',new THREE.BufferAttribute(positions,3));
  geo.setAttribute('bed',new THREE.BufferAttribute(bed,1));
  geo.computeVertexNormals();
  // Props meet the actual triangle, including where the far grid opens out.
  // Evaluating the continuous noise function between vertices can leave a gap.
  function cell(axis, value) {
    let low=0, high=axis.length-1;
    while(high-low>1){
      const mid=(high+low)>>>1;
      if(axis[mid]<=value)low=mid;
      else high=mid;
    }
    return low;
  }
  geo.userData.heightAt=(x,z)=>{
    const i=cell(xs,x), j=cell(zs,z), a=j*w+i;
    const u=(x-xs[i])/(xs[i+1]-xs[i]), v=(z-zs[j])/(zs[j+1]-zs[j]);
    if(u+v<=1)return bed[a]*(1-u-v)+bed[a+1]*u+bed[a+w]*v;
    return bed[a+w+1]*(u+v-1)+bed[a+1]*(1-v)+bed[a+w]*(1-u);
  };
  return geo;
}

export const VIEWS = {
  hero: { position:[2.15,1.07,36], target:[-6.2,5.88,-26], fov:49,
    end:[.65,.91,30.5], aim:[-7.5,8.35,-26], endFov:48.6, time:.05 },
  shore: { position:[1.05,.81,26.8], target:[-16.5,8.91,-17], fov:55,
    end:[.5,.9,22.3], aim:[-12,9.85,-21], endFov:55, time:.13 },
  cliff: { position:[-8,11.8,17], target:[-4.1,14.7,-26.5], fov:50,
    end:[-17,14.4,-5.7], aim:[-2.8,17.42,-27.5], endFov:52, time:.5 },
  lighthouse: { position:[-13.2,2.12,1.3], target:[-1.2,10.66,-26.5], fov:55,
    end:[-10.4,2.72,-3.15], aim:[-.54,12.14,-26.5], endFov:56, time:1 },
  motion: { position:[1.85,1.55,30.2], target:[-3,6.4,-25], fov:49, time:.94 },
  wide: { position:[-10.6,4.5,45.4], target:[-2.2,7.95,-26], fov:43, time:1 }
};
export const CAMERAS = ['hero','shore','cliff','lighthouse'];

export function makeDefault() {
  const scene=new THREE.Scene();
  scene.name='Default';
  scene.background=new THREE.Color(0xbfcbd0);
  scene.fog=new THREE.Fog(0xbabdc0,15,170);
  scene.add(new THREE.AmbientLight(0xeeeeee,2.15));
  const light=new THREE.DirectionalLight(0xffffff,1.35);
  light.position.set(-25,40,25);
  light.castShadow=true;
  Object.assign(light.shadow.camera,{left:-65,right:65,bottom:-65,top:65,far:170});
  light.shadow.bias=-.0007;
  scene.add(light);
  function add(geo,options,x=0,y=0,z=0){
    const mesh=new THREE.Mesh(geo,new THREE.MeshLambertMaterial(options));
    mesh.position.set(x,y,z);
    mesh.castShadow=mesh.receiveShadow=!options.transparent;
    scene.add(mesh);
    return mesh;
  }
  const land=grid(2);
  const colors=[], low=new THREE.Color(0x777779), high=new THREE.Color(0x779154);
  for(const y of land.attributes.bed.array) colors.push(...low.clone().lerp(high,ss(1.7,7,y)).toArray());
  land.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  add(land,{vertexColors:true});
  for(const [x,z,rx,rz,h] of STACKS){
    const floor=Math.min(-1,land.userData.heightAt(x,z)-.3);
    add(new THREE.CylinderGeometry(.42,1,h-floor,7),{color:0x77797c,flatShading:true},x,(h+floor)*.5,z).scale.set(rx,1,rz);
  }
  const {x,y,z}=TOWER;
  add(new THREE.CylinderGeometry(2.15,2.15,15.4,16),{color:0xfafafa},x,y+7.5,z);
  add(new THREE.CylinderGeometry(1.96,1.96,1.84,12),{color:0xffe399},x,y+TOWER.lens,z);
  add(new THREE.ConeGeometry(2.8,2.35,16),{color:0xde2923},x,y+TOWER.height-1.175,z);
  add(new THREE.BoxGeometry(6.3,3.2,4.2),{color:0xd9d3bb},HOUSE.x,HOUSE.y+1.55,HOUSE.z);
  add(new THREE.ConeGeometry(4.5,2.1,4,1,false,Math.PI/4),{color:0x914137},HOUSE.x,HOUSE.y+4.1,HOUSE.z).scale.z=.72;
  add(new THREE.PlaneGeometry(4200,4200).rotateX(-Math.PI/2),{color:0x23b7db,transparent:true,opacity:.83});
  return scene;
}
