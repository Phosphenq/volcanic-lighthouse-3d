import * as THREE from 'three/webgpu';
import {
  Fn, If, Loop, uniform, screenUV, vec2, vec3, float, texture, dot, length, normalize,
  mix, smoothstep as ss, max, min, sqrt, exp
} from 'three/tsl';
import { TOWER } from './world.js';

// Integrate the shaft in world metres up to the nearest MSAA scene depth.
// Each view ray samples only the part near its closest approach to the optical axis.
export function createBeam({scene,camera,textures,seconds,atmosphere}) {
  const centre=new THREE.Vector3(TOWER.x,TOWER.y+TOWER.lens,TOWER.z);
  const lens=uniform(centre), axis=uniform(new THREE.Vector3(-1,0,0));
  const eye=uniform(new THREE.Vector3()), right=uniform(new THREE.Vector3());
  const up=uniform(new THREE.Vector3()), forward=uniform(new THREE.Vector3());
  const power=uniform(0), noise=texture(textures.noise);
  const u=atmosphere.uniforms;

  const volume=Fn(([viewZ])=>{
    const xy=screenUV.mul(2).sub(1);
    const ray=forward.add(right.mul(xy.x)).sub(up.mul(xy.y)).toVar();
    const depth=min(viewZ.negate().mul(length(ray)),260).toVar();
    const rd=normalize(ray).toVar();
    const offset=eye.sub(lens).toVar();
    const ca=dot(axis,rd).toVar();
    const lateral=max(float(1).sub(ca.mul(ca)),.001).toVar();
    const closest=ca.mul(dot(offset,axis)).sub(dot(offset,rd)).div(lateral).clamp(0,depth).toVar();
    const hit=offset.add(rd.mul(closest)).toVar();
    const range=dot(hit,axis).toVar();
    const radius=range.max(0).mul(.073).add(.39).toVar();
    const gap=length(hit.sub(axis.mul(range)));
    const scatter=float(0).toVar();
    If(power.greaterThan(.0001).and(range.greaterThan(-1)).and(gap.lessThan(radius.mul(2.6))),()=>{
      const half=radius.mul(1.95).div(sqrt(lateral)).min(63);
      const near=max(closest.sub(half),0);
      const far=min(closest.add(half),depth);
      const step=far.sub(near).div(14);
      Loop(14,({i})=>{
        const q=offset.add(rd.mul(near.add(step.mul(float(i).add(.5))))).toVar();
        const d=dot(q,axis).toVar();
        const r=max(d,0).mul(.073).add(.39);
        const radial=length(q.sub(axis.mul(d))).div(r).toVar();
        const shape=exp(radial.mul(radial).mul(-1.92)).mul(.65).add(ss(1,.67,radial).mul(.35));
        const drift=vec2(q.x.add(q.z.mul(.37)).sub(seconds.mul(1.48)),q.y.mul(1.86).add(q.z.mul(.17)));
        const cloud=noise.sample(drift.div(46)).level(.6).rg;
        const fog=cloud.x.mul(.81).add(cloud.y.mul(.93)).add(.125);
        const falloff=exp(d.max(0).mul(-.022)).mul(ss(160,88,d)).mul(ss(.87,2.1,d));
        scatter.addAssign(step.div(r).mul(shape).mul(falloff).mul(fog));
      });
    });
    const color=vec3(1,.468,.129).mul(power).mul(scatter.mul(.36).min(1.28)).toVar();

    // Sea-level spray hangs at the foot of the cape. Wind changes the
    // density along the ray, leaving the foreground and moonlit sky clear.
    const span=min(115,depth);
    const mist=float(0).toVar();
    If(rd.y.lessThan(.245),()=>{
      Loop(9,({i})=>{
        const s=span.mul(float(i).add(.5)).div(9);
        const at=eye.add(rd.mul(s)).toVar();
        const p=at.xz.add(vec2(at.y.mul(.37),at.y.mul(2.5))).sub(vec2(seconds.mul(1.65),seconds.mul(.37)));
        const air=noise.sample(p.div(86)).level(1).rg;
        const cloud=ss(.36,.75,air.r.mul(.53).add(air.g.mul(.47)));
        const w=ss(1.3,9,s).mul(exp(max(at.y,.04).mul(-.5))).mul(ss(-.75,.42,at.y));
        mist.addAssign(cloud.mul(w));
      });
    });
    const forwardHaze=dot(rd,u.sunDir).max(0).pow(6);
    const seaLight=mix(u.fogAway,u.fogSun,forwardHaze).add(u.glow.mul(u.glowStrength).mul(forwardHaze).mul(.22));
    return color.add(seaLight.mul(mist).mul(span).mul(.00028).mul(u.hour.mul(1.85).add(.72)));
  });

  // Soft downward spill lights the nearby cliff while the narrow optical
  // beam travels out to sea. Both use the same azimuth and lantern switch.
  const spill=new THREE.SpotLight(0xffb665,0,66,.39,.91,2);
  spill.position.copy(centre);
  scene.add(spill,spill.target);
  return {
    volume,
    update(state){
      const theta=state.beamAngle ?? -.47+state.seconds*.47;
      const x=-Math.cos(theta),z=Math.sin(theta);
      axis.value.set(x,-.073,z).normalize();
      power.value=state.beam ? u.lamps.value : 0;
      spill.intensity=power.value*860;
      spill.target.position.set(centre.x+x*18,centre.y-15,centre.z+z*18);
      const f=Math.tan(camera.fov*Math.PI/360);
      eye.value.copy(camera.position);
      right.value.setFromMatrixColumn(camera.matrixWorld,0).multiplyScalar(f*camera.aspect);
      up.value.setFromMatrixColumn(camera.matrixWorld,1).multiplyScalar(f);
      forward.value.setFromMatrixColumn(camera.matrixWorld,2).negate();
    }
  };
}
