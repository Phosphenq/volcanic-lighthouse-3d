// The swash and the dry strand share the same triangles. All texture fields are generated at startup.
import * as THREE from 'three/webgpu';
import {
  attribute, vec2, vec3, vec4, float, texture, positionWorld, cameraPosition, normalWorldGeometry,
  normalize, mix, smoothstep, sin, pow, max, dot, cameraViewMatrix
} from 'three/tsl';
import { lin } from './core.js';
import { grid } from '../world.js';

export const rgb = hex => vec3(...lin(hex));

// Perturb the actual geometric normal in world space. This also handles nonuniformly scaled instances.
export const weatheredNormal = (normal, offset) =>
  cameraViewMatrix.mul(vec4(normalize(normal.add(offset)),0)).xyz;

export function createTerrain({ scene, atmosphere, textures, seconds }) {
  const geo=grid();
  const mat=new THREE.MeshStandardNodeMaterial();
  const p=positionWorld, n=normalWorldGeometry;
  const noise=texture(textures.noise), relief=texture(textures.normal);
  const shore=noise.sample(p.xz.mul(.038)), grain=noise.sample(p.xz.mul(.81)), grit=relief.sample(p.xz.mul(1.69));
  const stoneUV=p.xz.add(vec2(p.y.mul(.48),p.y.mul(.83)));
  const basalt=noise.sample(stoneUV.mul(.12));
  const fracture=noise.sample(vec2(p.z.sub(p.x.mul(.73)),p.y).mul(vec2(.165,.23)));
  const wet=smoothstep(.49,.12,p.y.add(shore.g.sub(.5).mul(.12)).add(sin(p.z.mul(.61).add(seconds.mul(.72))).mul(.025)));
  const beach=smoothstep(.98,.34,p.y);
  const tint=grain.g.mul(.45).add(shore.r.mul(.55));
  const sand=mix(rgb(0x14161a),rgb(0x22262c),tint)
    .mul(grain.b.mul(.8).add(.6)).mul(grit.a.mul(.96).add(.52))
    .mul(float(1).sub(wet.mul(.52)));
  const moss=smoothstep(.39,.66,basalt.r.mul(.64).add(basalt.g.mul(.36)))
    .mul(smoothstep(.54,.91,n.y)).mul(smoothstep(1.5,6.1,p.y));
  const rock=mix(rgb(0x23252c),rgb(0x525052),basalt.g)
    .mul(basalt.b.mul(.91).add(.54)).mul(fracture.g.mul(1.4).add(.29));
  const cap=mix(rgb(0x303c2a),rgb(0x465239),basalt.b).mul(basalt.g.mul(1.3).add(.38));
  const base=mix(mix(rock,cap,moss),sand,beach);
  const fine=grit.xy.sub(.5).mul(mix(.29,.048,wet));
  const slope=relief.sample(stoneUV.mul(.16)).xy.sub(.5).mul(.53);
  const r=mix(slope,fine,beach);
  mat.normalNode=weatheredNormal(n,vec3(r.x,r.x.add(r.y).mul(.31),r.y));
  mat.colorNode=base;
  mat.roughnessNode=mix(.92,mix(.065,.138,grain.r),wet);
  mat.aoNode=attribute('ao','float');
  const u=atmosphere.uniforms;
  const grazing=pow(max(float(1).sub(dot(n,normalize(cameraPosition.sub(p)))),0),4);
  mat.emissiveNode=u.mid.mul(base).mul(.21).add(u.horizonAway.mul(grazing).mul(wet).mul(.136))
    .add(u.horizonSun.mul(base).mul(beach.oneMinus()).mul(max(n.x.negate(),0)).mul(.27));
  const ao=new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(1),1);
  geo.setAttribute('ao',ao);
  const mesh=new THREE.Mesh(geo,mat);
  mesh.name='Black strand and headland';
  mesh.receiveShadow=mesh.castShadow=true;
  scene.add(mesh);
  return geo;
}
