// Pelagem: fios desenhados sobre a pose de repouso (não escorregam na animação) e cascas de pelo de verdade para quem está perto.
import * as THREE from 'three';
import { tune, U } from '../world.js';
const RUIDO = `
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n31(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
export function materialPelo({ fio = 1, casca = 0, longo = 0.02, tinta, curto } = {}) { // casca: 0 = pele; 0..1 = altura da camada
  const m = new THREE.MeshStandardMaterial({ roughness: 0.86, vertexColors: true, color: tinta || '#ffffff' });
  return tune(m, 'pelo' + (casca ? 'C' : '') + (curto ? 'L' : ''), (s) => {
    Object.assign(s.uniforms, { uSun: U.uSun, uGlow: U.uGlow, uFio: { value: fio }, uCasca: { value: casca }, uLongo: { value: longo } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;varying float vPl;uniform float uCasca,uLongo;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvR=position;vPl=color.a;${casca ? 'transformed+=normal*uCasca*uLongo*color.a+vec3(0.,-.45,-.75)*uCasca*uCasca*uLongo*color.a;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vR;varying float vPl;uniform float uFio,uCasca;uniform vec3 uGlow;${RUIDO}`)
      .replace('#include <color_fragment>', `
      vec3 pf=vR*uFio;float g1=n31(vec3(pf.x*95.,pf.y*55.+pf.z*20.,pf.z*30.)),g2=n31(vec3(pf.x*210.,pf.y*150.,pf.z*90.)),g3=n31(pf*9.);
      ${casca ? `float dens=n31(vec3(pf.x*260.,pf.y*230.,pf.z*200.))*.7+g2*.3;if(vPl<.12||dens<.32+uCasca*.42)discard;` : ''}
      diffuseColor.rgb*=vColor.rgb*mix(1.,${curto ? '(.90+.13*g1+.08*g2)*(.93+.14*g3)' : '(.62+.5*g1+.34*g2)*(.82+.36*g3)'},smoothstep(0.,.2,vPl))${casca ? '*(.72+.55*uCasca)' : '*mix(1.,.86,smoothstep(0.,.3,vPl))'};`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.2,.88,smoothstep(0.,.15,vPl))' + (curto ? '-.36*smoothstep(.2,.4,vPl);' : ';'))
      .replace('#include <normal_fragment_maps>', `if(vPl>.12){vec3 q=vec3(dFdx(g1+g2*.6),dFdy(g1+g2*.6),0.);normal=normalize(normal-q*vec3(1.,1.,0.)*${curto ? '.07' : '.35'}*smoothstep(16.,3.,length(vViewPosition)));}`)
      .replace('#include <opaque_fragment>', `float bor=pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.);outgoingLight+=diffuseColor.rgb*(uGlow*.5+.12)*bor*vPl;
      #include <opaque_fragment>`);
  });
}
