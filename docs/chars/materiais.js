// Materiais PBR compartilhados: um só conjunto de texturas por tipo, tingido por personagem e por vértice.
import * as THREE from 'three';
const M = { metalness: 1, roughness: 1, envMapIntensity: 1.25, side: 2 }, N = { metalness: 0, roughness: 1, side: 2 };
// tipo -> parâmetros, repetição por metro e força do relevo
const TIPOS = { metal: [M, 2, 0.3], malha: [M, 9, 1], aco: [{ ...M, envMapIntensity: 1.05 }, 7, 1], couro: [N, 6, 0.6], madeira: [{ ...N, side: 0 }, 2, 0.5], tecido: [N, 9, 0.8], galao: [N, 12.5, 0.8], cilio: [{ ...N, transparent: true, depthWrite: false, forceSinglePass: true, envMapIntensity: 0.3 }, 1, 0], pelo: [N, 3, 1], pele: [{ metalness: 0, roughness: 1 }, 1, 1], olho: [{ metalness: 0, roughness: 0.12, envMapIntensity: 0.9 }, 1, 1], fio: [{ ...N, alphaTest: 0.3, alphaToCoverage: true, envMapIntensity: 0.5 }, 1, 1], escudo: [{ ...N, side: 0 }, 1, 0.8], fiocapa: [{ ...N, envMapIntensity: 0.7 }, 1, 1], cristal: [{ metalness: 0, roughness: 0.08, envMapIntensity: 1.6 }, 1, 1] };
const PADRAO = { madeira: '#a77a4e', aco: '#c6cbd2' }, FIXO = { ouro: '#d9b25c', polido: '#b3b7bc', cru: '#d9cfbd', pintada: '#ffffff' };
const PELE = new THREE.Color(0.55, 0.49, 0.445); // tom médio da pele sob o sol do jogo
const LIB = /^PBR_(metal|malha|aco|couro|madeira|tecido|galao|pelo)(?:_([a-z]+))?/i, PROPRIO = /^(pele_[a-z]+|olho_[a-z]+|escudo_\d+|fiopelo|fiocapa|fio|cilios|cristal)$/;
// Luz própria de cada superfície, encaixada nos shaders do Three.js
const trocar = (s, a, b) => { if (!s.includes(a)) console.warn('shader: trecho ausente', a.slice(0, 40)); return s.replace(a, b); }, C = THREE.ShaderChunk;
const LUZES = {
  // pele: a luz entra e sai avermelhada na passagem para a sombra; brilho oleoso leve de frente
  pele: (f) => trocar(trocar(f, '#include <lights_physical_pars_fragment>', trocar(C.lights_physical_pars_fragment, 'vec3 irradiance = dotNL * directLight.color;', 'float ndl=dot(geometryNormal,directLight.direction);vec3 abre=vec3(.30,.17,.12);vec3 passa=clamp((vec3(ndl)+abre)/((1.+abre)*(1.+abre*.5)),0.,1.);vec3 irradiance = dotNL * directLight.color;vec3 irrPele=passa*directLight.color;').replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert', 'reflectedLight.directDiffuse += irrPele * BRDF_Lambert')), '#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=.55;'),
  // cabelo: as duas faces usam a mesma normal (sem manchas) e o brilho é contido, para o escuro continuar escuro
  fio: (f) => trocar(trocar(f, '#include <normal_fragment_begin>', C.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')), '#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=.35;'),
  fiocapa: (f) => trocar(f, '#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=.35;'),
  // metal: o céu reflete quase neutro (aço cinza, não azul) e as reentrâncias escurecem
  metal: (f) => trocar(f, '#include <lights_fragment_end>', '#include <lights_fragment_end>\n{float cz=dot(reflectedLight.indirectSpecular,vec3(.3,.55,.15));cz*=mix(.55,1.,smoothstep(.15,1.1,cz));reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,cz*mix(vec3(1.05,1.,.93),material.specularColor/max(1e-3,max(material.specularColor.r,max(material.specularColor.g,material.specularColor.b))),.75),.72);vec3 sd=reflectedLight.directSpecular;reflectedLight.directSpecular=sd/(1.+max(sd.r,max(sd.g,sd.b))*.7);}'),
  // pano: dobras largas somadas à trama e felpa que clareia o contorno
  tecido: (f) => trocar(trocar(trocar(f, '#include <common>', '#include <common>\nuniform sampler2D uDobN,uDobO;uniform float uDob;'), '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#ifdef USE_NORMALMAP_TANGENTSPACE
{vec2 du=vNormalMapUv*(1.55/9.);vec3 dn=texture2D(uDobN,du).xyz*2.-1.;float vale=texture2D(uDobO,du).r;normal=normalize(normal+tbn*vec3(dn.xy*uDob,0.));diffuseColor.rgb*=mix(1.,vale,uDob*.9);}
#endif`), '#include <lights_fragment_end>', '#include <lights_fragment_end>\n{float felpa=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);reflectedLight.directDiffuse*=1.+felpa*.55;reflectedLight.indirectDiffuse*=1.+felpa*1.1;}\nmaterial.specularColor*=.5;'),
};
LUZES.malha = LUZES.aco = LUZES.metal;
export class Materiais {
  constructor(ativos, ajustar = (m) => m) { this.at = ativos; this.ajustar = ajustar; this.cache = new Map(); this.env = null; }
  ambiente(env) { this.env = env; for (const m of this.cache.values()) if (m.envMap !== env) { const novo = !m.envMap !== !env; m.envMap = env; if (novo) m.needsUpdate = true; } }
  guardar(k, fn) { let m = this.cache.get(k); if (!m) { m = this.ajustar(fn()); m.envMap = this.env; this.cache.set(k, m); } return m; }
  biblioteca(tex, cor = '#ffffff', vc = false, sufixo = '', uso = '') { // uso: cada forma de desenhar (rígida, rosto, junção, bloco) tem a sua cópia, para o Three.js não trocar de programa a cada peça
    const tipo = tex.split('_')[0], [op, rep, rel] = TIPOS[tipo] || TIPOS.tecido, semMapa = tipo === 'metal' ? 0.4 : 0.85;
    const m = this.guardar(`lib|${tex}|${cor}|${vc}|${sufixo}|${uso}`, () => {
      const m = new THREE.MeshStandardMaterial({ color: cor, vertexColors: vc, ...op }); m.name = 'PBR_' + tex; m.lib = [tex, cor, vc, sufixo]; if (tipo === 'pele') { const c = m.color, l = c.r * 0.35 + c.g * 0.5 + c.b * 0.15; c.lerp(new THREE.Color(l, l, l), 0.3).multiply(PELE); } if (tipo === 'fio' && cor !== '#ffffff') { const c = m.color, k = Math.min(1, Math.max(0, (c.g - 0.1) / 0.2)); c.setRGB(c.r * (1.02 + 0.28 * k), c.g * (1 + 0.08 * k), c.b * (1 - 0.05 * k)); } // pele: menos laranja nos morenos; cabelo: o loiro na sombra não vira verde
      m.normalScale.setScalar(sufixo === 'polido' ? 0.12 : rel); if (tipo === 'cristal') return m;
      if (tipo === 'tecido') { const u = m.uDobras = { uDobN: { value: null }, uDobO: { value: null }, uDob: { value: 0 } }; this.com('dobras', 1, (t) => { if (t?.normal && t.orm) { u.uDobN.value = t.normal; u.uDobO.value = t.orm; u.uDob.value = 0.75; } }); }
      this.com(tex, rep, (t) => { if (!t) { m.roughness = semMapa; return; } m.map = t.basecolor || null; m.normalMap = t.normal || null; if (sufixo === 'polido') m.roughness = 0.3; else { m.roughnessMap = m.metalnessMap = m.aoMap = t.orm || null; if (!t.orm && tipo !== 'olho') m.roughness = semMapa; } m.needsUpdate = true; }); return m;
    });
    if (LUZES[tipo] && !m.luzPronta) {
      m.luzPronta = true; const antes = m.onBeforeCompile, kv = m.customProgramCacheKey(), u = m.uDobras; m.onBeforeCompile = (s, r) => { antes?.call(m, s, r); if (u) Object.assign(s.uniforms, u); s.fragmentShader = LUZES[tipo](s.fragmentShader); }; m.customProgramCacheKey = () => tipo + kv;
    }
    return m;
  }
  com(tex, rep, f) { const k = tex; if (this.jaTem?.has(k)) f(this.jaTem.get(k)); else this.mapas(tex, rep).then((t) => { (this.jaTem ||= new Map()).set(k, t); f(t); }); } // textura já na memória entra na hora: o efeito não é preparado duas vezes
  variante(m, uso) { const l = m.lib; return l ? this.biblioteca(...l, uso) : m; }
  branca(m, uso) { const l = m.lib; if (!l) return null; const b = this.biblioteca(l[0], '#fffffe', true, l[3], uso); if (!b.lisa) { b.lisa = true; b.color.setRGB(1, 1, 1); } return b; } // a cor vai para os vértices e peças de cores diferentes podem ser um desenho só
  mapas(tex, rep) { return (this['_' + tex] ||= (async () => { const d = this.at.man.texturas?.[tex]; if (!d) return null; const r = {}; await Promise.all(Object.entries(d).map(async ([k, v]) => { try { const t = await this.at.pedir(v.url, 3); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (!t.isCompressedTexture) t.flipY = false; t.repeat.setScalar(rep); t.anisotropy = 8; t.colorSpace = k === 'basecolor' ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; r[k] = t; } catch { /* sem este mapa */ } })); return r; })()); }
  async prontas() { await Promise.all(Object.keys(this).filter((k) => k[0] === '_').map((k) => this[k])); } // espera as texturas já pedidas
  // material do GLB: PBR_* e os nomes próprios usam a biblioteca; pele e cabelo aceitam cor; o resto fica como o artista fez
  de(orig, cores = {}, vc = false) {
    const n = orig.name || '', l = n.match(LIB);
    if (l) { const t = l[1].toLowerCase(), s = (l[2] || '').toLowerCase(); return this.biblioteca(t, FIXO[s] || (t === 'malha' ? cores.metal : cores[t]) || PADRAO[t] || '#ffffff', vc, s); }
    const p = n.match(PROPRIO)?.[1]; if (p && (p === 'cristal' || this.at.man.texturas?.[p === 'fiopelo' ? 'fio' : p === 'cilios' ? 'cilio' : p])) return this.biblioteca(p === 'fiopelo' ? 'fio' : p === 'cilios' ? 'cilio' : p, p === 'cilios' ? '#2a1d16' : /^(fio|fiocapa)$/.test(p) ? cores.cabelo || '#ffffff' : /^pele_[mf](rosto|velho|velha|guerra)?$/.test(p) ? cores.pele || '#ffffff' : '#ffffff', vc);
    const c = /cabelo|barba|hair|beard/i.test(n) ? cores.cabelo : /pele|skin/i.test(n) ? cores.pele : null;
    return this.guardar(`${orig.uuid}|${c || ''}`, () => { const m = orig.clone(); if (c) m.color.set(c); return m; });
  }
}
