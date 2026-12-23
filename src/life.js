import * as THREE from 'three/webgpu';
import {
  Fn, vec2, vec3, vec4, texture, attribute, varyingProperty, positionGeometry, positionView,
  cameraWorldMatrix, uv, sin, dot, length, mix, smoothstep as ss, fract,
  cameraNear, cameraFar, perspectiveDepthToViewZ, screenUV
} from 'three/tsl';
import { Rng, TAU } from './lib/core.js';
import { STACKS } from './world.js';

// Salt spray follows the same advancing swell as the ocean surface. Birth, arc and
// lifetime are analytical so a jump to any point in the take is repeatable.
function surfSpray({textures,seconds,atmosphere},{scenePass,sprayPass}) {
  const depth=perspectiveDepthToViewZ(scenePass.getTextureNode('depth').sample(screenUV),cameraNear,cameraFar);
  const sources=[
    [-4.6,-21,1.15],[-7.95,-22.67,1.5],[-3.1,-19.9,1.26],[-1.38,-17.7,1.25],
    [1.73,-14.5,1.1],[2.5,-11.2,.78],[-2.85,-24.3,1.45],[-2.92,-27.1,1.38],
    [-2.4,-30.6,1.06],[-1.92,-34.9,1.1],[-6.93,24.21,.58],[-4.2,27.8,.46],
    [.86,17.29,.5],[1.24,6.45,.82],[-4.23,7.88,.8]
  ];
  for(const [x,z,rx,rz] of STACKS){
    for(let i=0;i<5;i++){
      const a=i/5*TAU;
      sources.push([x+rx*.93*Math.sin(a),z+rz*.9*Math.cos(a),Math.min(1.47,rx*.36)]);
    }
  }
  const rng=new Rng(164), u=atmosphere.uniforms;
  const noise=texture(textures.noise);
  for(const fine of [false,true]){
    const origins=[],velocities=[];
    for(const [x,z,m] of sources){
      const count=Math.floor(m*(fine?288:86));
      for(let j=0;j<count;j++){
        const px=x+rng.range(-.65,.43)*m, pz=z+rng.range(-1.3,1.3)*m;
        const phase=rng.range(-.74,.65);
        const size=fine?rng.range(.013,.054):rng.range(.17,.79)*m;
        origins.push(px,pz,phase,size);
        velocities.push(rng.range(-1.29,1.63)*m,rng.range(.86,fine?5.67:4.32)*Math.sqrt(m),rng.range(-1.78,1.81)*m,rng.next());
      }
    }
    const geo=new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1,1));
    geo.setAttribute('emit',new THREE.InstancedBufferAttribute(new Float32Array(origins),4));
    geo.setAttribute('velocity',new THREE.InstancedBufferAttribute(new Float32Array(velocities),4));
    geo.instanceCount=origins.length/4;
    const emit=attribute('emit','vec4'), velocity=attribute('velocity','vec4');
    const mat=new THREE.MeshBasicNodeMaterial({transparent:true,depthWrite:false});
    const opacity=varyingProperty('float','sprayLife');
    mat.positionNode=Fn(()=>{
      const p=emit.xy;
      const warp=sin(p.y.mul(.183).add(p.x.mul(.063))).mul(.79)
        .add(sin(p.y.mul(.342).sub(seconds.mul(.18))).mul(.38));
      const phase=dot(p,vec2(.525,.08)).add(1.36).add(warp.mul(1.18));
      const age=fract(seconds.mul(1.98).sub(phase).add(Math.PI*.5).add(emit.z).div(TAU)).mul(TAU/1.98);
      const vy=velocity.y.mul(u.hour.mul(.255).add(.885));
      const duration=vy.div(4.905);
      const fraction=age.div(duration);
      const impact=sin(p.x.mul(.72).sub(seconds.mul(.81)).add(p.y.mul(.4))).mul(.28).add(.72);
      const size=emit.w.mul(fine?1:age.mul(.59).add(.92));
      const y=age.mul(vy.sub(age.mul(4.905))).add(.16);
      const drift=vec3(velocity.x.mul(age).add(age.mul(age).mul(.86)),y,velocity.z.mul(age));
      const corner=cameraWorldMatrix.mul(vec4(positionGeometry.xy.mul(size).mul(fine?vec2(.72,1.42):vec2(1)),0,0)).xyz;
      opacity.assign(ss(0,.067,fraction).mul(ss(.96,.43,fraction)).mul(impact).mul(fine?.76:.216));
      return vec3(p.x,0,p.y).add(drift).add(corner.mul(ss(1,.97,fraction)));
    })();
    const st=uv().sub(.5);
    const field=noise.sample(st.mul(.169).add(velocity.ww).add(vec2(.003,.018).mul(seconds))).gb;
    const cloud=ss(.213,.786,field.x.mul(.66).add(field.y.mul(.34)));
    const contact=ss(0,fine?.025:.18,positionView.z.sub(depth));
    mat.opacityNode=opacity.mul(contact).mul(fine ? ss(.49,.16,length(st)) :
      ss(.515,.046,length(st).add(field.y.sub(.5).mul(.18))).mul(cloud));
    mat.colorNode=mix(vec3(1,.91,.77),vec3(.183,.292,.44),u.hour).mul(velocity.w.mul(.46).add(.79));
    const mesh=new THREE.Mesh(geo,mat);
    mesh.name=fine?'Windborne droplets':'Breaking spray';
    mesh.renderOrder=fine?4:3;
    mesh.frustumCulled=false;
    sprayPass.scene.add(mesh);
  }
}

// Narrow swept outer primaries, a raised wrist, long banks and short independent flaps.
function seabirds(scene){
  const flock=new THREE.Group(), birds=[];
  const wing=new THREE.MeshStandardNodeMaterial({color:0x92979a,side:THREE.DoubleSide,roughness:.96});
  const bodyMat=new THREE.MeshStandardNodeMaterial({color:0xc2c5c6,roughness:.97});
  const feather=new THREE.MeshStandardNodeMaterial({color:0x2d3037,side:THREE.DoubleSide,roughness:.91});
  const rng=new Rng(341);
  const bodyGeo=new THREE.SphereGeometry(1,10,7);
  for(let i=0;i<9;i++){
    const group=new THREE.Group();
    const body=new THREE.Mesh(bodyGeo,bodyMat);
    body.scale.set(.071,.064,.272);
    group.add(body);
    const head=new THREE.Mesh(bodyGeo,bodyMat);
    head.scale.set(.062,.065,.09);
    head.position.set(0,.034,-.25);
    group.add(head);
    const wings=[];
    for(const sign of [-1,1]){
      const elbow=new THREE.Group(),wrist=new THREE.Group();
      elbow.position.x=.046*sign;
      wrist.position.set(.387*sign,.068,-.054);
      elbow.add(wrist);group.add(elbow);
      function panel(verts,index,material,parent){
        const g=new THREE.BufferGeometry();
        g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
        g.setIndex(index);
        g.computeVertexNormals();
        const mesh=new THREE.Mesh(g,material);
        mesh.scale.x=sign;
        parent.add(mesh);
      }
      panel([0,0,-.106,0,0,.148,.387,.068,-.126,.387,.068,.018],[0,1,2,2,1,3],wing,elbow);
      panel([0,0,-.072,0,0,.072,.227,-.055,.019,.212,-.056,.113],[0,1,2,2,1,3],wing,wrist);
      panel([.227,-.055,.019,.212,-.056,.113,.39,-.126,.179],[0,1,2],feather,wrist);
      wings.push({elbow,wrist,sign});
    }
    group.scale.setScalar(rng.range(.76,1.13));
    flock.add(group);
    birds.push({group,wings,phase:rng.range(0,TAU),orbit:i<5?0:1,index:i%5,dy:rng.range(-1.6,2.32)});
  }
  flock.name='Gliding gulls';
  scene.add(flock);
  const direction=new THREE.Vector3();
  return time=>{
    for(const {group,wings,phase,orbit,index,dy} of birds){
      const a=time*(orbit?.113:.145)+index*.17+(orbit?1.09:-.961);
      const flap=Math.sin(time*13.8+phase)*Math.pow(Math.max(Math.sin(time*1.41+phase),0),8);
      const slope=Math.sin(time*.66+phase);
      group.position.set((orbit?-18:-25)+Math.sin(a)*24,
        (orbit?14.6:20)+dy+slope*.88,-52-orbit*14+Math.cos(a)*17+phase);
      direction.set(24*Math.cos(a),.39*Math.cos(time*.66+phase),-17*Math.sin(a)).normalize();
      group.rotation.set(Math.asin(direction.y),Math.atan2(-direction.x,-direction.z),-.19*Math.sin(a)-.14*slope,'YXZ');
      for(const {elbow,wrist,sign} of wings){
        elbow.rotation.z=sign*(flap*.43+.044*slope);
        wrist.rotation.z=sign*(flap*.29-.081+.068*Math.sin(time*.82+phase));
      }
    }
  };
}

export function createLife(context,post) {
  surfSpray(context,post);
  const birds=seabirds(context.scene);
  return ()=>birds(context.seconds.value);
}
