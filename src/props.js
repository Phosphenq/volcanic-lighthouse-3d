import * as THREE from 'three/webgpu';
import { createGrass } from './lib/grass.js';
import { createWind } from './lib/shading.js';
import { g } from './lib/globals.js';
import { smoothstep as ss } from './lib/core.js';
import { noise,headland,pathZ,TOWER,HOUSE } from './world.js';

export function plantCape({scene,textures,atmosphere,seconds},heightAt) {
  const wind=createWind({g,textures});
  const grass=createGrass({
    heightAt, noise, atmosphere, wind, seed:617, center:[13,-27],radius:34,density:210,
    height:[.21,.56], palette:{root:0x242b19,mid:0x677042,tip:0xb8a66e,dry:0xa78b55},
    densityAt(x,z) {
      if(headland(x,z)<1.9 || Math.hypot(x-TOWER.x,z-TOWER.z)<3.15 ||
        Math.abs(x-HOUSE.x)<4.2 && Math.abs(z-HOUSE.z)<2.78 ||
        x>11 && Math.abs(z-pathZ(x))<.87)return 0;
      const tufts=noise.fbm(x*1.1,z*1.1,2)+noise.noise2(x/3,z/3)*.65;
      return ss(-.32,.37,tufts)*ss(1.9,3.8,headland(x,z));
    }
  });
  scene.add(grass.group);
  return ()=>{
    wind.uniforms.time.value=seconds.value;
    wind.uniforms.strength.value=.57+atmosphere.uniforms.hour.value*.36;
  };
}

export function instances(scene,name,geometry,material,list,shadows=true){
  if(!list.length)return;
  const mesh=new THREE.InstancedMesh(geometry,material,list.length);
  const item=new THREE.Object3D();
  for(let i=0;i<list.length;i++){
    const [x,y,z,sx,sy,sz,rx,ry,rz,tone]=list[i];
    item.position.set(x,y,z);
    item.rotation.set(rx,ry,rz,'YXZ');
    item.scale.set(sx,sy,sz);
    item.updateMatrix();
    mesh.setMatrixAt(i,item.matrix);
    if(tone!==undefined)mesh.setColorAt(i,new THREE.Color(tone,tone,tone));
  }
  mesh.name=name;
  mesh.castShadow=shadows;
  mesh.receiveShadow=true;
  scene.add(mesh);
  return mesh;
}
