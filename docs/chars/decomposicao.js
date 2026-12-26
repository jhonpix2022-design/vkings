// Decomposição: a pele perde a cor, mancha, seca e abre; o pano suja e rasga; por baixo aparece a ossada de verdade.
import * as THREE from 'three';
const Q = () => new THREE.Quaternion(), meio0 = (a, b) => a.clone().add(b).multiplyScalar(0.5);
const RUIDO = 'float pH(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float pN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(pH(i),pH(i+vec3(1,0,0)),f.x),mix(pH(i+vec3(0,1,0)),pH(i+vec3(1,1,0)),f.x),f.y),mix(mix(pH(i+vec3(0,0,1)),pH(i+vec3(1,0,1)),f.x),mix(pH(i+vec3(0,1,1)),pH(i+vec3(1,1,1)),f.x),f.y),f.z);}float pF(vec3 p){return pN(p)*.5+pN(p*2.1+3.)*.3+pN(p*4.7+7.)*.2;}\n';
const COR = {
  pele: `float a=pF(vPod*9.),b=pF(vPod*26.+5.),lu=dot(diffuseColor.rgb,vec3(.35,.5,.15));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(lu)*vec3(.86,.93,1.),smoothstep(.03,.2,uPod)*.8);
float mv=smoothstep(.62-uPod*.75,.78-uPod*.6,a);diffuseColor.rgb=mix(diffuseColor.rgb,lu*mix(vec3(.62,.72,.38),vec3(.42,.24,.36),b),mv*smoothstep(.14,.34,uPod)*.85);
diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.055,.032,.02),vec3(.15,.095,.05),b),smoothstep(.36,.66,uPod+(a-.5)*.3)*.94);
float fu=a*.62+b*.38-(1.-smoothstep(.5,.86,uPod)*1.15)*.75-.12;if(uPod>.5&&fu>0.)discard;if(uPod>.5)diffuseColor.rgb*=smoothstep(0.,-.05,fu)*.75+.25;`,
  pano: `float a=pF(vPod*7.),b=pF(vPod*31.+5.),lu=dot(diffuseColor.rgb,vec3(.35,.5,.15));
diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(lu),vec3(.12,.085,.05),.55)*(.55+b*.6),smoothstep(.12,.95,uPod+(a-.5)*.45)*.86);
float fu=a*.7+b*.3-mix(1.,.6,smoothstep(.6,1.,uPod));if(uPod>.6&&fu>0.)discard;if(uPod>.6)diffuseColor.rgb*=smoothstep(0.,-.06,fu)*.7+.3;`,
  fio: `float a=pF(vPod*14.);diffuseColor.rgb*=mix(1.,.6,uPod);if(a>1.18-smoothstep(.55,.92,uPod)*1.1)discard;`,
  metal: `float a=pF(vPod*22.);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.07,.035,.02),vec3(.17,.085,.045),a),smoothstep(.35,.62,a*.7+uPod*.45-.12)*smoothstep(.3,1.,uPod)*.9);`,
};
const tipoDe = (m, malha) => { const n = `${m.name} ${malha.name}`; return /pele|cilio|skin/i.test(n) ? 'pele' : /olho|dente|teeth|tongue|lingua/i.test(n) ? 'olho' : /fio|cabelo|barba|hair/i.test(n) ? 'fio' : /metal|malha|aco/i.test(n) ? 'metal' : 'pano'; };
function material(orig, tipo, u, some) {
  const m = orig.clone(), antes = orig.onBeforeCompile, k = orig.customProgramCacheKey(), T = COR[tipo] ? tipo : 'pele'; m.userData = { pod: 1, some };
  m.onBeforeCompile = (s, r) => { antes?.call(orig, s, r); s.uniforms.uPod = u; s.uniforms.uChao = u.chao; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPod;uniform float uPod,uChao;').replace('#include <project_vertex>', `{float me=length(modelMatrix[0].xyz);transformed-=normalize(objectNormal)*smoothstep(.3,${T === 'pele' ? '.75' : '1.'},uPod)*${T === 'pele' ? '.011' : T === 'pano' ? '.02' : '.006'}/me;}vPod=(modelMatrix*vec4(transformed,1.)).xyz;${T === 'pele' || T === 'fio' ? '' : '{float alt=max(0.,vPod.y-uChao);transformed+=inverse(mat3(modelMatrix))*vec3(0.,-alt*.3*smoothstep(.5,1.,uPod),0.);}'}\n#include <project_vertex>`); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPod;uniform float uPod;\n' + RUIDO).replace('#include <color_fragment>', '#include <color_fragment>\n{' + COR[T] + '}'); };
  m.customProgramCacheKey = () => 'pod' + T + k; return m;
}
export class Decomposicao {
  constructor(p, sis) { this.p = p; this.sis = sis; this.u = { value: 0, chao: { value: -1e4 } }; this.mats = new Map(); this.vt = 0; }
  em(v) { // 0 = acabou de morrer, 1 = só a ossada
    this.u.value = v; if (v < 0.02) return; if (!this.p.semFusao) { this.p.semFusao = true; this.p.mostrar(); } /* as peças apodrecem separadas */ for (const m of this.p.malhas) { if (Array.isArray(m.material)) { m.material = m.material.map((x) => this.trocar(x, m)); continue; } m.material = this.trocar(m.material, m); if (m.material.userData.some && v > 0.4) m.visible = false; if (v > 0.9 && m.material.userData.tipo === 'pele') m.visible = false; } if (v > 0.45) this.ossada();
  }
  trocar(m, malha) { if (m.userData?.pod) return m; let c = this.mats.get(m); if (!c) { const t = tipoDe(m, malha); c = material(m, t, this.u, t === 'olho'); c.userData.tipo = t; this.mats.set(m, c); } else for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'envMap']) if (c[k] !== m[k]) { c[k] = m[k]; c.needsUpdate = true; } return c; }
  async ossada() { // cada osso é encaixado entre as juntas deste corpo
    if (this.ossos) return; this.ossos = []; let g; try { g = await (this.sis._ossada ||= this.sis.at.gltf.loadAsync('./cenario/ossada.glb')); } catch (e) { console.warn('Ossada:', e); return; } if (this.p.morto) return;
    const { p } = this, R = p.rig, J = g.scene.userData.juntas || g.userData?.juntas || g.parser.json.scenes[0].extras.juntas, j = (n) => new THREE.Vector3(...J[n]), P = (c) => { const o = R.mapa.get(c); return o && R.pos.get(o).clone(); }, H = (P('head').y - meio0(P('upperLegL'), P('upperLegR')).y) / (1.565 - 0.894), mat = (this.sis._osso ||= osso());
    const meio = meio0, qO = meio(j('hip_l'), j('hip_r')), oO = meio(j('shoulder_l'), j('shoulder_r')), qR = meio(P('upperLegL'), P('upperLegR')), oR = meio(P('upperArmL'), P('upperArmR')), ky = (oR.y - qR.y) / (oO.y - qO.y), lx = (P('upperArmL').x - P('upperArmR').x) / (j('shoulder_l').x - j('shoulder_r').x), tr = (de, para, e) => new THREE.Matrix4().makeTranslation(para.x, para.y, para.z).multiply(new THREE.Matrix4().makeScale(e.x, e.y, e.z)).multiply(new THREE.Matrix4().makeTranslation(-de.x, -de.y, -de.z));
    const osso2 = (a, b, A, B) => { const x = b.clone().sub(a), y = B.clone().sub(A), l = y.length() / x.length(), q = Q().setFromUnitVectors(x.clone().normalize(), y.clone().normalize()); return new THREE.Matrix4().compose(A, q, new THREE.Vector3(l, l, l)).multiply(new THREE.Matrix4().makeTranslation(-a.x, -a.y, -a.z)); };
    for (const m0 of g.scene.children) { const c = m0.name, L = c.at(-1), l = L.toLowerCase(), t = c.slice(0, -1), o = R.mapa.get(c) || (c === 'neck' ? R.mapa.get('head') : null); if (!o) continue; let M;
      if (c === 'hips' || c === 'chest') M = tr(qO, qR, new THREE.Vector3(Math.min(lx, 1.12 * H), ky, H)); else if (c === 'neck') M = tr(oO, oR, new THREE.Vector3(H, (P('head').y - oR.y) / (1.565 - oO.y), H)); else if (c === 'head') M = tr(new THREE.Vector3(0, 1.565, -0.035), P('head'), new THREE.Vector3(H, H, H));
      else if (t === 'upperArm') M = osso2(j('shoulder_' + l), j('elbow_' + l), P(c), P('lowerArm' + L)); else if (t === 'lowerArm') M = osso2(j('elbow_' + l), j('wrist_' + l), P(c), P('hand' + L)); else if (t === 'upperLeg') M = osso2(j('hip_' + l), j('knee_' + l), P(c), P('lowerLeg' + L)); else if (t === 'lowerLeg') M = osso2(j('knee_' + l), j('ankle_' + l), P(c), P('foot' + L));
      else if (t === 'hand') { const d = R.dedos(L), s = L === 'L' ? 1 : -1; if (!d) continue; M = osso2(j('wrist_' + l), new THREE.Vector3(s * 0.283, 0.815, 0.052), d.mao, d.m); } else M = tr(j('ankle_' + l), P(c), new THREE.Vector3(H, H, H));
      const me = o.matrixWorld.getMaxScaleOnAxis() / p.corpo.matrixWorld.getMaxScaleOnAxis(), base = new THREE.Matrix4().compose(R.pos.get(o), R.mundo.get(o), new THREE.Vector3(me, me, me)).invert(), n = new THREE.Mesh(m0.geometry, mat); m0.updateMatrix(); n.applyMatrix4(base.multiply(M).multiply(m0.matrix)); n.name = 'osso_' + c; n.castShadow = n.receiveShadow = true; o.add(n); this.ossos.push(n); }
  }
  descartar() { for (const m of this.mats.values()) m.dispose(); for (const o of this.ossos || []) o.removeFromParent(); }
}
function osso() { // osso velho: creme, com terra nas reentrâncias
  const m = new THREE.MeshStandardMaterial({ color: '#cfc09a', roughness: 0.82 }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPod;').replace('#include <project_vertex>', 'vPod=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPod;\n' + RUIDO).replace('#include <color_fragment>', '#include <color_fragment>\n{float a=pF(vPod*13.),b=pF(vPod*60.);diffuseColor.rgb*=mix(vec3(.3,.2,.11),vec3(1.),smoothstep(.3,.62,a*.75+b*.25))*(.8+b*.35);}'); }; m.customProgramCacheKey = () => 'ossada'; return m;
}
