import * as THREE from 'three/webgpu';
import {
  Fn, vec2, vec3, float, texture, attribute, varyingProperty, positionLocal, positionWorld, cameraPosition,
  normalize, abs, dot, length, sin, cos, mix, smoothstep as ss, pow, max, exp, reflect, reflector, screenUV
} from 'three/tsl';
import { LAYER } from './lib/globals.js';
import { TOWER, STACKS } from './world.js';
import { rgb } from './lib/terrain.js';

// The strand is a signed depth field. No painted distance band or screen-space foam.
export function createOcean({scene,camera,atmosphere,textures,seconds}, land) {
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',land.attributes.position);
  geo.setAttribute('bed',land.attributes.bed);
  geo.setIndex(land.index);
  const u=atmosphere.uniforms, t=seconds, bed=attribute('bed','float');
  const noise=texture(textures.noise), relief=texture(textures.normal);
  const mat=new THREE.MeshBasicNodeMaterial({side:THREE.DoubleSide});
  const slope=varyingProperty('vec2','oceanSlope');
  const crest=varyingProperty('float','breakerHeight');
  const amplitude=mix(1,1.56,u.hour);
  const surf=ss(.11,-1.85,bed);
  const sea=ss(-.2,-4.8,bed);
  const mirror=reflector({resolutionScale:.62,bounces:false});
  mirror.target.rotateX(-Math.PI/2);
  scene.add(mirror.target);
  mirror.reflector.getVirtualCamera(camera).layers.disable(LAYER.NO_REFLECT);

  mat.positionNode=Fn(()=>{
    const p=positionLocal.xz;
    const h=float(0).toVar(), grad=vec2(0).toVar();
    const twist=sin(p.y.mul(.183).add(p.x.mul(.063))).mul(.79)
      .add(sin(p.y.mul(.342).sub(t.mul(.18))).mul(.38));
    // Sum a travelling swell and oblique wind waves, sharpening the rising face.
    function wave(x,z,omega,amp,phase,warp,sharp){
      const k=vec2(x,z);
      const a=dot(p,k).sub(t.mul(omega)).add(phase).add(twist.mul(warp)).toVar();
      const f=sin(a).toVar();
      h.addAssign(f.add(f.mul(f).sub(.5).mul(sharp)).mul(amp));
      grad.addAssign(k.mul(cos(a)).mul(f.mul(2*sharp).add(1)).mul(amp));
      return f;
    }
    const swell=wave(.525,.08,1.98,.31,1.36,1.18,.41);
    const cross=wave(.36,-.22,1.83,.166,2.4,.74,.25);
    wave(1.02,.52,3.14,.085,.8,1.7,.24);
    wave(.81,-.97,3.37,.057,3.6,.65,.3);
    wave(2.28,.35,4.59,.035,1.1,1.55,.14);
    wave(1.85,2.09,4.82,.028,2.2,1.18,.17);
    const chop=noise.sample(p.div(21).sub(vec2(t.mul(.052),t.mul(.014)))).level(0).gb.sub(.5);
    const size=amplitude.mul(surf.mul(.58).add(sea.mul(.42))).mul(ss(380,98,length(p)));
    const surge=sin(p.x.mul(.32).add(p.y.mul(.125)).sub(t.mul(1.24)).add(twist.mul(.61)));
    const swash=surge.mul(.122).add(swell.mul(.052)).add(chop.x.mul(.074)).add(.074);
    const y=h.add(chop.x.mul(.16)).add(chop.y.mul(.059)).mul(size).add(swash.mul(surf.oneMinus()));
    slope.assign(grad.mul(size));
    crest.assign(swell.mul(.79).add(cross.mul(.21)).add(chop.x.mul(.31)));
    return vec3(p.x,y,p.y);
  })();

  mat.colorNode=Fn(()=>{
    const world=positionWorld, p=world.xz, gap=max(world.y.sub(bed),0).toVar();
    const eye=cameraPosition.sub(world), distance=length(eye), V=normalize(eye).toVar();
    const swash=ss(.86,.012,gap);
    const drift=vec2(t.mul(1.04),t.mul(.28));
    const a=relief.sample(p.sub(drift).div(20.3)).xy.sub(.5);
    const b=relief.sample(p.add(drift.mul(.47)).div(7.6)).xy.sub(.5);
    const c=relief.sample(p.sub(drift.yx.mul(.59)).div(2.8)).xy.sub(.5);
    const ripples=a.mul(.31).add(b.mul(.2)).add(c.mul(.115)).mul(amplitude)
      .mul(ss(.008,.96,gap).mul(.66).add(.34)).mul(ss(195,22,distance).mul(.68).add(.32));
    const g=slope.add(ripples).toVar();
    const N=normalize(vec3(g.x.negate(),1,g.y.negate())).toVar();
    const along=max(dot(N,V),0).toVar();
    const fresnel=pow(along.oneMinus(),4).mul(.57).add(.048);
    const R=reflect(V.negate(),N).toVar();
    R.y.assign(abs(R.y).add(.012));
    const sky=atmosphere.skyReflect(R).toVar();
    const distort=vec2(g.x.mul(.05),g.y.mul(.42)).mul(ss(210,24,distance));
    const reflection=mirror.sample(vec2(screenUV.x.oneMinus(),screenUV.y).add(distort).clamp(.002,.998));
    const surface=mix(sky,reflection.rgb,reflection.a.mul(.78));
    const top=ss(-.08,.67,world.y).mul(surf);
    const deep=mix(rgb(0x092a38),rgb(0x226571),top.mul(.8).add(.17));
    const water=deep.mul(u.mid.mul(.67).add(.29)).add(u.horizonSun.mul(top).mul(.046));
    const tint=mix(vec3(.55,.65,.71),vec3(.76),u.hour);
    const radiance=mix(water,surface.mul(tint),fresnel).toVar();
    const h=normalize(V.add(u.sunDir));
    const cosine=dot(N,h).saturate();
    const glitter=pow(cosine,730).mul(19).add(pow(cosine,104).mul(1.26));
    radiance.addAssign(u.sunColor.mul(glitter).mul(u.sunVisible).mul(ss(.014,.22,gap)));
    // A broad, broken reflection under the lantern, never a second sun.
    const lamp=vec3(TOWER.x,TOWER.y+TOWER.lens,TOWER.z).sub(world);
    const returnRay=max(dot(N,normalize(V.add(normalize(lamp)))),0);
    radiance.addAssign(vec3(1,.41,.13).mul(pow(returnRay,102)).mul(u.lamps).mul(exp(length(lamp).mul(-.022))).mul(.64));
    // Bounded advection keeps a retreating tongue from stretching over long visits.
    const tide=sin(p.y.mul(.125).sub(t.mul(1.24)).add(p.x.mul(.12)));
    const flow=p.sub(drift.mul(.39)).sub(vec2(tide.mul(.83).mul(swash),sin(t.mul(.75).add(p.x)).mul(.12)));
    const churn=noise.sample(flow.div(15)).rg.sub(.5);
    const eddy=flow.add(churn.mul(.74)).add(noise.sample(flow.div(4)).gb.sub(.5).mul(.24));
    const large=noise.sample(eddy.div(12.7));
    const small=noise.sample(eddy.div(3.2).add(drift.mul(.088)));
    const fine=noise.sample(eddy.div(.93));
    const bubbles=ss(.48,.75,small.a).mul(.46).add(ss(.33,.68,fine.a).mul(.29))
      .add(ss(.3,.72,large.a).mul(.25));
    const lace=large.g.mul(.34).add(small.g.mul(.23)).add(fine.b.mul(.12)).add(bubbles.mul(.31));
    const band=ss(.135,.001,gap.add(churn.y.mul(.135)).add(fine.g.sub(.5).mul(.065)));
    const front=ss(.022,.002,gap).mul(ss(.31,.65,lace));
    const retiring=ss(.48,.045,gap).mul(ss(.4,.611,lace)).mul(.94);
    const comb=ss(.31,.77,crest.add(churn.x.mul(.7))).mul(ss(-.06,.21,gap))
      .mul(ss(-5.3,-1.1,bed));
    const whitecaps=ss(.61,.96,crest.add(large.b.sub(.49).mul(.65))).mul(amplitude).mul(.67);
    const lip=ss(.11,.57,world.y.add(small.g.sub(.5).mul(.37))).mul(ss(-8.1,-.72,bed))
      .mul(ss(.58,.98,crest.add(churn.x.mul(.53))));
    const breaking=max(comb,whitecaps).mul(ss(.197,.62,lace)).max(lip.mul(ss(.21,.56,lace)));
    let boil=float(0);
    for(const [x,z,rx,rz] of STACKS.slice(0,8)){
      const radius=length(p.sub(vec2(x,z)).div(vec2(rx,rz)));
      boil=max(boil,ss(1.96,.98,radius.add(churn.y.mul(.49))));
    }
    const foam=max(max(front.mul(.92),band.mul(ss(.28,.596,lace))),max(retiring,breaking))
      .max(boil.mul(ss(.22,.575,lace))).saturate();
    const froth=mix(vec3(.71,.79,.85),vec3(.152,.245,.35),ss(.29,1,u.hour))
      .add(u.sunColor.mul(u.sunVisible).mul(.36)).mul(large.g.mul(.55).add(fine.g.mul(.67)).add(.405));
    const shallows=mix(rgb(0x171d24),surface.mul(.43),fresnel);
    const edge=ss(.0001,.012,gap.add(fine.a.sub(.5).mul(.012)));
    return mix(mix(shallows,radiance,ss(0,.29,gap)),froth,foam.mul(edge));
  })();
  const mesh=new THREE.Mesh(geo,mat);
  mesh.name='Atlantic swell and run-up';
  mesh.layers.set(LAYER.NO_REFLECT);
  mesh.frustumCulled=false;
  scene.add(mesh);
  return mesh;
}
