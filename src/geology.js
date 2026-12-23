import * as THREE from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  vec2, vec3, float, texture, positionWorld, positionGeometry, normalWorldGeometry, mix,
  smoothstep, sin, abs, fract, max, pow, dot, cameraPosition, normalize
} from 'three/tsl';
import { Rng, TAU, createNoise, smoothstep as ss } from './lib/core.js';
import { rgb, weatheredNormal } from './lib/terrain.js';
import { noise, heightAt, shoreline, headland, STACKS } from './world.js';
import { instances } from './props.js';

function stone({textures,atmosphere}, pebble=false) {
  const mat=new THREE.MeshStandardNodeMaterial();
  const p=positionWorld, n=normalWorldGeometry;
  const noise=texture(textures.noise), relief=texture(textures.normal);
  const a=vec2(p.x.add(p.z.mul(.48)),p.y.add(p.z.mul(.28)));
  const b=vec2(p.z.sub(p.x.mul(.52)),p.y.sub(p.x.mul(.28)));
  const q=mix(a,b,.31).add(p.xz.mul(.37));
  const strata=noise.sample(q.mul(vec2(.046,.118)));
  const chipped=noise.sample(a.mul(.155).add(strata.rg.mul(.015)));
  const weather=noise.sample(b.mul(.42).sub(chipped.gb.mul(.013)));
  const pits=noise.sample(q.mul(1.34));
  const macro=relief.sample(a.mul(.085)).xy.sub(.5);
  const grain=relief.sample(b.mul(.52)).xy.sub(.5);
  const fleck=relief.sample(p.xz.mul(1.6).add(p.y.mul(.57))).xy.sub(.5);
  const wet=smoothstep(2.35,.35,p.y.add(chipped.g.mul(.37)));
  const moss=smoothstep(.32,.83,n.y).mul(smoothstep(2.6,6,p.y))
    .mul(smoothstep(.29,.64,strata.r.add(chipped.g.mul(.53)).sub(.19)));
  const joint=abs(fract(p.y.mul(.93).add(strata.g.mul(1.27)).add(chipped.b.mul(.12))).sub(.5));
  const tone=strata.r.mul(.46).add(chipped.g.mul(.32)).add(weather.b.mul(.22));
  const base=mix(rgb(0x171b23),rgb(0x535154),tone).mul(chipped.b.add(.49)).mul(weather.g.add(.46));
  const shade=mix(base,mix(rgb(0x293324),rgb(0x58613b),weather.g),moss)
    .mul(smoothstep(.0,.046,joint).mul(.29).add(.71));
  const wetRock=mix(rgb(0x11151c),rgb(0x3c3b39),tone).mul(pits.b.mul(.78).add(.6));
  const glint=pow(max(float(1).sub(dot(n,normalize(cameraPosition.sub(p)))),0),4);
  mat.colorNode=pebble ? wetRock : shade.mul(float(1).sub(wet.mul(.38)));
  mat.roughnessNode=pebble ? pits.r.mul(.17).add(.115).add(wet.oneMinus().mul(.36)) :
    mix(chipped.g.mul(.24).add(.65),weather.r.mul(.16).add(.23),wet);
  const d=pebble ? grain.mul(.085).add(fleck.mul(.136)) :
    macro.mul(.53).add(grain.mul(.32)).add(fleck.mul(.21));
  mat.normalNode=weatheredNormal(n,vec3(d.x,d.y,d.x.sub(d.y).mul(.63)));
  mat.aoNode=pebble ? smoothstep(-.5,.51,positionGeometry.y).mul(.67).add(.33) :
    strata.g.mul(.49).add(.56);
  // Light from the open ocean reaches the outer planes of the basalt. The
  // sheltered side stays dark, even as the exposed caps reflect the sky.
  const u=atmosphere.uniforms;
  const exposed=smoothstep(-.4,.95,n.x.negate().add(n.y.mul(.57)).add(macro.x.mul(.36)));
  const bounce=u.horizonSun.mul(pebble?wetRock:shade).mul(exposed.mul(.87).add(.11))
    .mul(mix(.29,.746,smoothstep(.37,.96,u.hour)));
  mat.emissiveNode=u.mid.mul(pebble ? wetRock : shade).mul(.185).add(bounce)
    .add(u.horizonAway.mul(glint).mul(wet).mul(pebble ? .055 : .024));
  return mat;
}

// Angular fracture lines survive in silhouette. Each peak has several overlapping
// spurs with separate erosion fields and an underwater skirt.
function stackGeometry(rx,rz,height,lean,seed,sharp) {
  const n=createNoise(seed);
  const cells=54, rings=36;
  const pos=[], index=[];
  for(let j=0;j<=rings;j++){
    const f=j/rings, y=f*(height+1.85)-1.85;
    const joint=.44+.095*Math.sin(seed*3.1);
    const foot=.45*ss(.63,.08,f);
    const neck=sharp ? .29+.13*ss(.48,.78,f)+.13*ss(.38,.09,f) :
      .29+.19*ss(.72,.5,f)+.08*Math.sin(f*4.4+seed);
    const shoulder=sharp ? .018 : .073;
    const profile=(neck+foot+shoulder*ss(joint-.13,joint,f)*ss(joint+.23,joint+.015,f))
      *(1-.35*ss(.72,.968,f))*(1-ss(.815+(seed%7)*.016,1,f));
    for(let i=0;i<cells;i++){
      const a=i/cells*TAU, x=Math.cos(a), z=Math.sin(a);
      const vertical=n.fbm(x*2+f*.79,z*2+f*.74,4);
      const crags=n.fbm(x*3.1+z*2.7,f*7.7,4);
      const seams=n.noise2(x*7+z,f*19);
      const r=profile*(1+.27*vertical+.127*crags+.041*seams);
      pos.push(rx*x*r+lean*f+.21*Math.sin(f*13+seed)*Math.min(1,height/6),
        y+Math.min(.33,height*.036)*(vertical+crags*.74+seams*.35)*ss(1,.976,f),
        rz*z*r+f*rz*.11);
      if(j<rings){
        const m=i+j*cells,o=(i+1)%cells+j*cells;
        index.push(m,m+cells,o,o,m+cells,o+cells);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// Broken hexagonal prisms. The bevel and the small changes in section along
// each shaft give the low sun real edges to rake over.
function shaft(seed) {
  const rng=new Rng(seed), pos=[], indices=[];
  const sides=6;
  const rays=Array.from({length:sides},(_,i)=>{
    const a=TAU*i/6+rng.range(-.09,.09), r=rng.range(.91,1.08);
    return [Math.sin(a)*r,Math.cos(a)*r,rng.range(-.015,.009)];
  });
  const rows=[[0,.94],[.27,1],[.51,.97],[.69,1.03],[.82,.985],[.975,.96],[.998,.84]];
  rows.forEach(([h,r],j)=>{
    for(let i=0;i<6;i++){
      const [x,z,chip]=rays[i];
      const scale=r*rng.range(.966,1.033);
      pos.push(x*scale+Math.sin(j*.37)*.048,h+chip*(j===0?0:1),z*scale);
      if(j){
        const a=(j-1)*6+i,b=(j-1)*6+(i+1)%6;
        indices.push(a,b,a+6,b,b+6,a+6);
      }
    }
  });
  const cap=6*(rows.length-1);
  for(let i=1;i<5;i++)indices.push(cap,cap+i,cap+i+1,0,i+1,i);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setIndex(indices);
  const flat=g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

function boulder(seed,detail,round) {
  const base=new THREE.IcosahedronGeometry(1,detail);
  base.deleteAttribute('normal');
  base.deleteAttribute('uv');
  const geo=mergeVertices(base);
  const pos=geo.attributes.position, n=createNoise(seed);
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i);
    const erode=n.fbm(x*1.6+y*.42,z*1.5-y*.59,4);
    const a=1+erode*(round?.17:.5);
    const cap=Math.sign(y)*Math.pow(Math.abs(y),round?.87:.65);
    pos.setXYZ(i,x*a+y*.11,cap*a,z*a-y*.083);
  }
  geo.computeVertexNormals();
  return geo;
}

function stacks(scene,mat) {
  const group=new THREE.Group();
  scene.add(group);
  group.name='Reef and sea stacks';
  function spur(x,z,rx,rz,h,lean,seed,sharp=false) {
    const mesh=new THREE.Mesh(stackGeometry(rx,rz,h,lean,seed,sharp),mat);
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.position.set(x,0,z);
    group.add(mesh);
  }
  for(const [x,z,rx,rz,h,lean,seed] of STACKS){
    const sharp=seed===45 || seed===67;
    spur(x,z,rx,rz,h,lean,seed,sharp);
    if(h<3 || sharp)continue;
    if(seed===11)spur(x-rx*.32,z+.33,rx*.41,rz*.58,h*.91,lean*.41,419,true);
    const rng=new Rng(seed*39);
    for(let j=0;j<5;j++){
      const angle=TAU*j/6+.33, f=rng.range(.36,.88);
      const k=rng.range(.34,.61);
      const scale=(j===2 && seed===11) ? .72 : (1-f*.86)*rng.range(.27,.59);
      spur(x+Math.cos(angle)*rx*f,z+Math.sin(angle)*rz*f,rx*k,rz*k,h*scale,
        lean*scale+rng.range(-.31,.31),seed*31+j,true);
    }
  }
}

function organPipes(scene,mat) {
  const rng=new Rng(219), batches=[[],[],[],[]];
  const add=(x,z,r,top,bottom,tilt,scale=1)=>{
    if(top<=bottom+.25)return;
    const h=top-bottom, roll=tilt+rng.range(-.042,.042);
    rng.pick(batches).push([x,bottom,z,r,h,r*scale,rng.range(-.065,.035),rng.range(-.16,.16),
      roll,rng.range(.63,1.33)]);
  };
  for(let j=0;j<52;j++)for(let i=0;i<54;i++){
    const x=-9+(i+.5*(j%2))*.91+rng.range(-.103,.103), z=-47+j*.82+rng.range(-.114,.114);
    const e=headland(x,z);
    if(e>2.9 || e<-6.8 || heightAt(x,z)>10.95)continue;
    const patch=noise.fbm(x*.127,z*.153,3);
    const shelf=ss(-6.8,2.4,e+patch*1.9);
    const top=11.46*shelf + patch*1.47 + rng.range(-.74,.81);
    const ground=heightAt(x,z);
    if(top<ground-.2 || top<.08)continue;
    add(x,z,rng.range(.49,.61),Math.min(12.1,top),Math.min(ground-.5,-.88),.054+.068*patch);
  }
  for(const [x,z,rx,rz,h] of STACKS){
    const count=Math.floor(rx*7);
    for(let i=0;i<count;i++){
      const a=i/count*TAU;
      const arm=rng.range(.63,1);
      const top=(1.03-arm)*h*.66+rng.range(.04,.67);
      add(x+Math.sin(a)*rx*arm,z+Math.cos(a)*rz*arm,rng.range(.26,.64),top,-1.7,-.105);
    }
  }
  batches.forEach((items,i)=>instances(scene,'Jointed basalt',shaft(575+i),mat,items));
  return batches.reduce((a,b)=>a+b.length,0);
}

function strand(scene,mat,wet,land){
  const surface=land.userData.heightAt;
  const rng=new Rng(12345);
  const groups=Array.from({length:10},()=>[]);
  const marks=[];
  function stoneAt(x,z,r,kind=1,aspect=1){
    const ground=surface(x,z);
    const ry=r*rng.range(.44,.8)*aspect, rz=r*rng.range(.68,1.38);
    const y=ground+ry*rng.range(.24,.52);
    const tone=rng.chance(.078)?rng.range(1.7,2.9):rng.range(.46,1.44);
    const group=kind===0 ? rng.int(0,2) : kind===2 ? rng.int(3,5) : rng.int(6,9);
    groups[group].push([x,y,z,r,ry,rz,rng.range(-.19,.19),rng.range(0,TAU),rng.range(-.24,.24),tone]);
    if(r>.045)marks.push([x,z,r,rz]);
  }
  // Compose a clear pass for the ground camera through two banks of wave-polished basalt.
  const clusters=[
    [3.09,33.15,.46],[2.43,33.63,.207],[3.73,32.74,.36],[1.77,33.97,.146],
    [-.18,32.89,.44],[-.83,32.3,.51],[-.47,32.08,.295],
    [2.26,29.52,.265],[3.12,28.32,.42],[4.57,27.8,.85],[-3.73,27.8,.57],
    [3.58,23.2,.36],[4.48,22.58,.78],[6.67,22.19,.95],[-6.3,24.3,1.14],
    [1.73,17.4,.63],[.18,16.9,.54],[4.31,15.87,.745],[5.65,14.5,1.01],
    [-3.6,7.8,1.03],[1.72,6.53,1.33],[4.7,5.5,.7],[6.7,1.53,1.2]
  ];
  for(const [x,z,r] of clusters){
    stoneAt(x,z,r,2);
    for(let i=0;i<38;i++){
      const a=rng.range(0,TAU), d=r*rng.range(1.05,2.95);
      const size=r*rng.range(.038,.43)**1.39;
      const px=x+d*Math.cos(a), pz=z+d*Math.sin(a);
      if(pz>29 && Math.abs(px-(pz-30.5)*.28-.65)<.46 && size>.14)continue;
      stoneAt(px,pz,size,size>.12?2:1);
    }
  }
  for(let i=0;i<12600;i++){
    const z=rng.range(-14,38),x=shoreline(z)+rng.range(-1.3,15);
    const patch=noise.fbm(x*.39,z*.37,3);
    if(rng.next()>.24+patch*.85+ss(3,8,x-shoreline(z))*.47)continue;
    const r=.014+.137*rng.next()**4;
    stoneAt(x,z,r,r>.112 && z>20 ? 2:1);
  }
  for(let i=0;i<9400;i++){
    const z=rng.range(21,37),x=rng.range(.18,8);
    if(x<shoreline(z)-.31 || rng.next()>.51+noise.fbm(x*.7,z*.9,2))continue;
    stoneAt(x,z,.009+.04*rng.next()**2);
  }
  for(let i=0;i<1740;i++){
    const x=rng.range(-7,38),z=rng.range(-44,13),edge=headland(x,z);
    if(edge>2.3 || edge< -10)continue;
    const r=rng.range(.13,1.2)**1.85;
    stoneAt(x,z,r,0,1.3);
  }
  for(const [x,z,rx,rz] of STACKS){
    for(let i=0;i<26;i++){
      const a=rng.range(0,TAU),d=rng.range(.72,1.52),r=rng.range(.27,1.33);
      const px=x+rx*d*Math.sin(a),pz=z+rz*d*Math.cos(a);
      const bottom=surface(px,pz);
      if(bottom< -1.65)continue;
      rng.pick(groups.slice(0,3)).push([px,bottom*.5,pz,r,-bottom*.58+r*.62,r*.86,0,a,0,rng.range(.65,1.4)]);
    }
  }
  groups.forEach((items,i)=>instances(scene,i<3?'Talus':'Rounded cobbles',
    boulder(617+i,i<3?2:i<6?5:1,i>=3),i<3?mat:wet,items,i<6));
  // Local occlusion directly on the bed keeps small stones grounded between the sun shadows.
  const pos=land.attributes.position,ao=land.attributes.ao;
  let stride=1;
  while(pos.getZ(stride)===pos.getZ(0))stride++;
  const originX=pos.getX(0),originZ=pos.getZ(0);
  const ix=new Float32Array(stride),iz=new Float32Array(pos.count/stride);
  for(let i=0;i<ix.length;i++)ix[i]=pos.getX(i)-originX;
  for(let j=0;j<iz.length;j++)iz[j]=pos.getZ(j*stride)-originZ;
  for(const [x,z,r,rz] of marks){
    const a=ix.findIndex(v=>v>=x-originX-1.65*r), b=iz.findIndex(v=>v>=z-originZ-1.65*rz);
    for(let j=b;iz[j]<z-originZ+1.65*rz;j++)for(let i=a;ix[i]<x-originX+1.65*r;i++){
      const k=j*stride+i,dist=Math.hypot((pos.getX(k)-x)/r,(pos.getZ(k)-z)/rz);
      ao.setX(k,Math.min(ao.getX(k),.17+.83*ss(.37,1.6,dist)));
    }
  }
  return groups.reduce((a,b)=>a+b.length,0);
}

export function createGeology(context,land){
  const rough=stone(context), smooth=stone(context,true);
  stacks(context.scene,rough);
  const columns=organPipes(context.scene,rough);
  const stones=strand(context.scene,rough,smooth,land);
  console.log('[basalt]',columns,'columns and',stones,'stones');
}
