import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { vec2, vec3, mix, texture, positionWorld, normalWorldGeometry, fract, smoothstep, abs } from 'three/tsl';
import { Rng, TAU } from './lib/core.js';
import { rgb, weatheredNormal } from './lib/terrain.js';
import { heightAt, TOWER as L, HOUSE as H, pathZ } from './world.js';
import { instances } from './props.js';

function masonry(textures,colour,painted=true){
  const mat=new THREE.MeshStandardNodeMaterial({roughness:.81});
  const p=positionWorld;
  const noise=texture(textures.noise);
  const a=vec2(p.x.add(p.z.mul(.69)),p.y);
  const runoff=noise.sample(a.mul(vec2(.49,.043)));
  const chips=noise.sample(a.mul(.773));
  const flecks=noise.sample(p.zy.mul(.5));
  const stain=runoff.r.mul(.53).add(runoff.g.mul(.47)).add(chips.g.mul(.27));
  const salt=smoothstep(.72,.924,stain);
  const joint=smoothstep(.016,.054,abs(fract(p.y.mul(3.76).add(chips.b.mul(.033))).sub(.5)));
  const wash=mix(rgb(colour),rgb(0x756653),salt.mul(painted?.51:.23));
  mat.colorNode=wash.mul(runoff.g.mul(.19).add(chips.b.mul(.28)).add(flecks.g.mul(.17)).add(.68))
    .mul(joint.mul(painted?.096:.248).add(painted?.904:.752));
  const grit=texture(textures.normal).sample(a.mul(.82)).xy.sub(.5);
  mat.normalNode=weatheredNormal(normalWorldGeometry,vec3(grit.x,grit.y,grit.x.negate()).mul(.112));
  return mat;
}

// Bake the repeated architectural details into one mesh per material.
function building(scene,origin) {
  const batches=new Map();
  function add(geo,mat,x=0,y=0,z=0,ry=0,rx=0,rz=0){
    geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')));
    geo.translate(x+origin.x,y+origin.y,z+origin.z);
    if(!batches.has(mat))batches.set(mat,[]);
    const nonIndexed=geo.index ? geo.toNonIndexed() : geo;
    nonIndexed.deleteAttribute('uv');
    batches.get(mat).push(nonIndexed);
  }
  function box(mat,w,h,d,...args){add(new THREE.BoxGeometry(w,h,d),mat,...args)}
  function drum(mat,rb,rt,y,h,steps=56){
    add(new THREE.CylinderGeometry(rt,rb,h,steps),mat,0,y+h/2);
  }
  function rail(mat,r,t,y){
    add(new THREE.TorusGeometry(r,t,6,64),mat,0,y,0,0,Math.PI/2);
  }
  function flush(name){
    for(const [mat,parts] of batches){
      const mesh=new THREE.Mesh(mergeGeometries(parts),mat);
      mesh.name=name;
      mesh.castShadow=!mat.transparent && !mat.userData.bloom;
      mesh.receiveShadow=true;
      scene.add(mesh);
    }
  }
  return {add,box,drum,rail,flush};
}

function windows(box,palette) {
  const {iron,trim,warm,dim}=palette;
  return function pane(x,y,z,yaw,w,h,lit=true,subdued=false,slope=0){
    const piece=(mat,dx,dy,dz,bx,by,bz)=>{
      box(mat,bx,by,bz,x+dx*Math.cos(yaw)+dz*Math.sin(yaw),y+dy,
        z-dx*Math.sin(yaw)+dz*Math.cos(yaw),yaw,slope);
    };
    piece(trim,0,0,0,w+.23,h+.26,.12);
    piece(iron,0,0,.068,w+.09,h+.09,.052);
    piece(lit?(subdued?dim:warm):iron,0,0,.103,w,h,.032);
    piece(iron,0,0,.133,.05,h+.05,.041);
    piece(iron,0,.125*h,.136,w+.04,.05,.04);
    piece(trim,0,-h/2-.106,.041,w+.29,.115,.26);
  };
}

function tower(scene,palette){
  const {add,box,drum,rail,flush}=building(scene,L);
  const {iron,trim,ash,red,copper,paint,glass,core,dim,timber}=palette;
  const pane=windows(box,palette);
  drum(ash,2.96,2.78,-.57,.96);
  drum(ash,2.75,2.57,.39,.81);
  drum(trim,2.69,2.66,1.2,.19);
  drum(paint,2.52,1.715,1.39,9.71);
  drum(red,1.715,1.59,11.1,1.51);
  drum(trim,1.62,1.67,12.61,.28);
  drum(ash,1.69,2.16,12.89,.52);
  drum(trim,2.23,2.37,13.41,.2);
  drum(iron,2.49,2.49,13.61,.155);
  drum(red,1.63,1.47,13.76,.935);
  drum(iron,1.6,1.6,14.69,.2);
  // Raised courses and tapered buttresses.
  for(let i=0;i<18;i++)rail(trim,2.519-i*.043,.019,1.46+i*.52);
  for(let i=0;i<16;i++){
    const a=TAU*(i+.5)/16,x=Math.sin(a),z=Math.cos(a);
    box(trim,.092,9.68,.084,x*2.119,6.24,z*2.119,a,-.083);
    box(iron,.121,.66,.121,x*1.939,13.198,z*1.939,a,.75);
  }
  // Salt-blackened iron gallery and the upper service ring.
  for(let i=0;i<40;i++){
    const a=TAU*i/40,s=Math.sin(a),c=Math.cos(a);
    add(new THREE.CylinderGeometry(.026,.034,1.064,7),iron,2.346*s,14.277,2.346*c);
    if(i%4===0)box(iron,.105,.15,.123,s*2.344,13.834,c*2.344,a);
  }
  for(const [y,t] of [[13.91,.022],[14.28,.022],[14.816,.044]])rail(iron,2.347,t,y);
  rail(copper,1.576,.048,14.895);
  // Door and slit windows stand radially out from the battered wall.
  const door=-.39, dx=Math.sin(door),dz=Math.cos(door);
  box(trim,1.5,2.8,.26,dx*2.51,1.71,dz*2.51,door,-.07);
  box(timber,1.19,2.53,.168,dx*2.711,1.67,dz*2.711,door,-.095);
  box(iron,1.62,.11,.44,dx*2.55,3.073,dz*2.55,door);
  for(let i=0;i<3;i++)box(ash,1.7,.19,.41,dx*(2.88+i*.33),.33-i*.156,dz*(2.88+i*.33),door);
  for(const yaw of [-.39,-1.96,1.18,2.75]){
    for(const [y,lit] of [[4.8,true],[7.8,false],[10.23,true]]){
      const r=2.53-(y-1.39)*.083;
      pane(Math.sin(yaw)*r,y,Math.cos(yaw)*r,yaw,.49,.93,lit,true,-.083);
    }
  }
  const facets=14;
  for(let i=0;i<facets;i++){
    const a=TAU*i/facets, mid=a+Math.PI/facets;
    const x=Math.sin(a), z=Math.cos(a);
    box(iron,.07,2.04,.082,1.435*x,L.lens,1.435*z,a);
    box(glass,2.84*Math.sin(Math.PI/facets),1.98,.024,Math.sin(mid)*1.401,L.lens,Math.cos(mid)*1.401,mid);
    if(i%2===0)box(iron,.026,2.06,.029,1.422*Math.sin(mid),L.lens,1.422*Math.cos(mid),mid,0,.31);
  }
  rail(iron,1.435,.024,15.315);
  rail(iron,1.435,.024,16.51);
  drum(iron,1.51,1.51,16.92,.17);
  drum(copper,1.72,1.64,17.09,.13);
  drum(iron,.48,.32,14.85,.61);
  drum(core,.51,.51,15.24,1.37,48);
  for(let i=-6;i<=6;i++){
    const f=i/6;
    rail(core,.53+.103*(1-f*f),.057,L.lens+i*.109);
    if(i%3===0)rail(dim,.655-.092*f*f,.012,L.lens+i*.109+.056);
  }
  const cap=[[1.66,17.2],[1.55,17.31],[1.41,17.56],[1.12,17.85],[.71,18.066],[.31,18.16],[.09,18.24],[0,18.24]];
  add(new THREE.LatheGeometry(cap.map(v=>new THREE.Vector2(...v)),48),copper);
  for(let i=0;i<14;i++){
    const a=i/14*TAU;
    const curve=new THREE.CatmullRomCurve3(cap.slice(0,-1).map(([r,y])=>new THREE.Vector3(Math.sin(a)*r,y+.012,Math.cos(a)*r)));
    add(new THREE.TubeGeometry(curve,10,.023,4,false),iron);
  }
  add(new THREE.SphereGeometry(.15,12,8),copper,0,18.255);
  drum(iron,.036,.014,18.32,.81,8);
  flush('Light station');
}

function cottage(scene,palette) {
  const {add,box,flush}=building(scene,H), pane=windows(box,palette);
  const {iron,trim,ash,timber,red,paint,copper}=palette;
  box(ash,7.44,.965,4.52,0,-.116,0);
  box(paint,7.2,2.43,4.33,0,1.55,0);
  for(const end of [-1,1]){
    const shape=new THREE.Shape();
    shape.moveTo(-2.16,2.67); shape.lineTo(0,4.24); shape.lineTo(2.16,2.67);
    add(new THREE.ExtrudeGeometry(shape,{depth:.116,bevelEnabled:false}),paint,end*3.47,0,0,end*Math.PI/2);
    const x=end*3.606;
    for(const z of [-1.04,1.04])pane(x,1.572,z,end*Math.PI/2,.785,1.196,true,z>0);
    pane(x,3.128,0,end*Math.PI/2,.46,.54,true,true);
    for(const z of [-2.13,2.13])box(trim,.166,2.48,.166,x,1.56,z);
  }
  for(const side of [-1,1]){
    const pitch=.627*side;
    box(red,7.72,.126,2.989,0,3.414,side*1.19,0,pitch);
    for(let i=0;i<=36;i++){
      box(copper,.032,.048,3,-3.78+i*.21,3.486,side*1.225,0,pitch);
    }
    box(iron,7.8,.11,.143,0,2.552,side*2.4);
    for(const x of [-2.76,-1.37,1.35,2.74])pane(x,1.54,side*2.166,side===1?0:Math.PI,.848,1.2,true,x===-1.37);
    for(let j=0;j<14;j++)box(trim,7.16,.025,.044,0,.45+.145*j,side*2.17);
  }
  box(copper,7.81,.135,.178,0,4.316,0);
  box(trim,1.28,2.27,.17,0,1.254,2.2);
  box(timber,1.066,2.106,.151,0,1.168,2.332);
  box(ash,1.44,.184,.517,0,.118,2.517);
  pane(0,1.815,2.437,0,.563,.492,true,true);
  box(ash,.627,1.76,.644,2.48,4.19,-.37);
  box(trim,.761,.139,.756,2.48,5.092,-.37);
  box(iron,.452,.22,.393,2.48,5.236,-.37);
  flush('Keeper’s house');
}

function pathAndFence(scene,{ash,timber,iron}){
  const rng=new Rng(82), stones=[], posts=[];
  const path=(x,z)=>new THREE.Vector3(x,heightAt(x,z),z);
  for(let x=12;x<33;x+=.51){
    const z=pathZ(x), dz=(pathZ(x+.1)-z)*10;
    for(let j=0;j<3;j++){
      const p=path(x+rng.range(-.061,.061),z+(j-1)*.45+rng.range(-.05,.05));
      const grade=(heightAt(p.x+.17,p.z)-heightAt(p.x-.17,p.z))/.34;
      stones.push([p.x,p.y-.075,p.z,.345,.13,.319,0,rng.range(-.174,.174)-Math.atan(dz),Math.atan(grade),rng.range(.65,1.46)]);
    }
  }
  instances(scene,'Flagstones',new THREE.CylinderGeometry(.91,1,1.76,7),ash,stones);
  const spans=[];
  function fence(points){
    const uprights=points.map(([x,z])=>{
      const v=path(x,z),h=rng.range(.94,1.21);
      posts.push([x,v.y+h*.36,z,.133,h*1.28,.155,rng.range(-.038,.038),rng.next()*.3,rng.range(-.05,.05),rng.range(.7,1.4)]);
      v.y+=h*.87;
      return v;
    });
    for(let i=1;i<uprights.length;i++){
      const a=uprights[i-1],b=uprights[i];
      const mid=a.clone().lerp(b,.5);
      mid.y-=.195;
      spans.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a,mid,b]),10,.027,5,false));
    }
  }
  fence(Array.from({length:13},(_,i)=>[11.35+i*1.69,pathZ(11.35+i*1.69)+1.29]));
  fence(Array.from({length:10},(_,i)=>[5.6+.044*(i-4)**2,-35.6+i*1.42]));
  fence([[7.9,19.5],[8.6,17.24],[8.8,14.86],[9.39,12.74],[9.48,10.48]]);
  instances(scene,'Timber uprights',new THREE.BoxGeometry(),timber,posts);
  const ropes=new THREE.Mesh(mergeGeometries(spans),iron);
  ropes.castShadow=true;
  scene.add(ropes);
}

export function createStation({scene,atmosphere,textures}){
  const u=atmosphere.uniforms;
  const metal=(color,roughness,metalness)=>new THREE.MeshStandardNodeMaterial({color,roughness,metalness});
  const source=(power)=>{
    const mat=new THREE.MeshBasicNodeMaterial();
    mat.colorNode=mix(rgb(0x394857),rgb(0xffbe6b).mul(vec3(1,.68,.44)).mul(power),u.lamps);
    mat.userData.bloom=u.lamps;
    return mat;
  };
  const timber=metal(0x64503b,.94,0);
  const grain=texture(textures.noise).sample(positionWorld.xz.mul(1.47).add(positionWorld.y.mul(.059)));
  timber.colorNode=mix(rgb(0x503b28),rgb(0x998474),grain.g);
  const palette={
    trim:masonry(textures,0xddd4c6), paint:masonry(textures,0xe6ded1),
    red:masonry(textures,0x973b2b,false), ash:masonry(textures,0x57534f,false),
    iron:metal(0x23252a,.47,.71),copper:metal(0x3e514d,.5,.56),timber,
    core:source(11.5),warm:source(1.27),dim:source(.62),
    glass:new THREE.MeshStandardNodeMaterial({color:0x98b7bd,transparent:true,opacity:.195,depthWrite:false,roughness:.086,metalness:.18})
  };
  tower(scene,palette);
  cottage(scene,palette);
  pathAndFence(scene,palette);
  const lens=new THREE.PointLight(0xffb051,0,8,2);
  lens.position.set(L.x,L.y+L.lens,L.z);
  const porch=new THREE.PointLight(0xffae59,0,6,2);
  porch.position.set(H.x-.5,H.y+2.06,H.z+2.91);
  scene.add(lens,porch);
  return ()=>{
    lens.intensity=23*u.lamps.value;
    porch.intensity=5*u.lamps.value;
  };
}
