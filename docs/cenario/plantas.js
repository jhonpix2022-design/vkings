// Floresta, pedras e capim. Árvores em 3 níveis: galhos completos, galhos simples e imagem de 2 triângulos.
import * as THREE from 'three';
import { tune, U, NOISE, MAPFN, lerp, clamp, rnd } from '../world.js';
import { rr, rocha } from './formas.js';

class Malha { // triângulos indexados com cor por vértice
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; }
  v(p, n, u, c) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(...u); this.c.push(c, c, c); return this.p.length / 3 - 1; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g; }
}
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V3(0, 1, 0);
function tubo(m, P, R, lados, rep, esc) { let len = 0, a0 = 0; P.forEach((p, i) => { if (i) len += p.distanceTo(P[i - 1]); for (let j = 0; j <= lados; j++) { const a = j / lados * 6.283, n = V3(Math.cos(a), 0, Math.sin(a)), raiz = i ? 1 : 1 + 0.35 * Math.max(0, Math.sin(a * 4 + 1)); const k = m.v(V3(p.x + n.x * R[i] * raiz, p.y, p.z + n.z * R[i] * raiz), n, [j / lados * rep, -len * esc], i ? 1 : 0.6); if (!i && !j) a0 = k; } }); for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < lados; j++) { const q = a0 + i * (lados + 1) + j; m.i.push(q, q + lados + 1, q + 1, q + 1, q + lados + 1, q + lados + 2); } }
// galho: cartela em V ao longo de uma curva; a=giro, inc=subida, cai=peso na ponta
function galho(m, o, a, inc, L, larg, cai, rolo, seg, dobra, c0, c1, fora, abre = 0) {
  const d = V3(Math.cos(a), 0, Math.sin(a)), l = V3(-Math.sin(a), 0, Math.cos(a)), vr = rnd() < 0.5 ? 0 : 0.5, cr = Math.cos(rolo), sr = Math.sin(rolo), col = dobra ? [-1, 0, 1] : [-1, 1], b = m.p.length / 3;
  for (let i = 0; i <= seg; i++) { const s = i / seg, c = V3(o.x, o.y, o.z).addScaledVector(d, L * s * Math.cos(inc)); c.y += L * (Math.sin(inc) * s - cai * s * s);
    for (const k of col) { const p = c.clone().addScaledVector(l, k * larg * cr); p.y += k * larg * sr - Math.abs(k) * larg * dobra; const n = V3(p.x - fora.x, (p.y - fora.y) * 0.8, p.z - fora.z).normalize().multiplyScalar(0.8).addScaledVector(UP, 0.55).normalize(); m.v(p, n, [0.004 + s * 0.99, vr + 0.25 + k * 0.215], lerp(c0, c1, s)); } }
  const w = col.length; for (let i = 0; i < seg; i++) for (let k = 0; k < w - 1; k++) { const q = b + i * w + k; m.i.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); }
}
function abeto(h, R, lod) {
  const T = new Malha(), F = new Malha(), P = [0, 0.02, 0.35, 0.7, 1].map((t) => V3(Math.sin(t * 3) * 0.06, h * t - (t ? 0 : 0.35), Math.cos(t * 2) * 0.05)); tubo(T, P, [0.3, 0.2, 0.15, 0.08, 0.015].map((r) => r * h / 11), lod ? 5 : 9, 1, 0.5);
  const N = lod ? 13 : 25, y0 = 0.13; for (let i = 0; i < N; i++) { const t = i / (N - 1), y = lerp(y0, 0.965, t ** 0.9), raio = R * (1 - t) ** 0.8 * (0.8 + 0.2 * Math.min(1, t * 9)) + 0.22, n = lod ? 4 : t > 0.8 ? 5 : 6, g0 = i * 2.4 + rnd();
    for (let k = 0; k < n; k++) { const L = raio * rr(0.78, 1.14), c = lerp(0.62, 1, t); galho(F, V3(0, y * h + rr(-0.12, 0.12), 0), g0 + k / n * 6.283 + rr(-0.25, 0.25), lerp(0.08, 0.75, t ** 1.6), L, L * (lod ? 0.42 : 0.31) + 0.1, lerp(0.42, 0.15, t), rr(-0.3, 0.3), lod ? 1 : 3, lod ? 0 : 0.35, 0.42 * c, 1.12 * c, V3(0, y * h - raio * 0.35, 0)); } }
  for (let k = 0; k < (lod ? 2 : 4); k++) galho(F, V3(0, h * 0.93, 0), k * 1.6, 1.35, h * 0.085, 0.16, 0, 0, 1, 0, 0.8, 1.15, V3(0, h * 0.9, 0));
  return [T.geo(), F.geo()];
}
function betula(h, lod) {
  const T = new Malha(), F = new Malha(), cx = (t) => V3(Math.sin(t * 2.2) * 0.35, 0, Math.sin(t * 3.1 + 1) * 0.22 - 0.18), P = [0, 0.03, 0.3, 0.6, 0.85, 1].map((t) => cx(t).setY(h * t - (t ? 0 : 0.35))); tubo(T, P, [0.19, 0.13, 0.105, 0.07, 0.035, 0.01], lod ? 5 : 9, 1, 0.55);
  const N = lod ? 11 : 24, m = V3(0, h * 0.68, 0); for (let i = 0; i < N; i++) { const t = i / (N - 1), y = lerp(0.3, 0.97, t), o = cx(y).setY(y * h), a = i * 2.4 + rr(-0.3, 0.3), raio = (Math.sin(Math.PI * clamp(0.16 + t * 0.8)) * 1.75 + 0.35) * rr(0.8, 1.15), inc = lerp(0.5, 1.15, t), e = raio * 0.55;
    if (!lod) { const f = o.clone().add(V3(Math.cos(a) * raio * Math.cos(inc) * 0.7, raio * Math.sin(inc) * 0.7, Math.sin(a) * raio * Math.cos(inc) * 0.7)); const b = T.p.length / 3; for (const [q, r] of [[o, 0.028], [f, 0.008]]) for (let k = 0; k < 4; k++) { const an = k / 3 * 6.283, n = V3(Math.cos(an), 0.3, Math.sin(an)); T.v(q.clone().addScaledVector(n, r), n, [k * 0.1, q.y * 0.4], 0.5); } for (let k = 0; k < 3; k++) T.i.push(b + k, b + 4 + k, b + k + 1, b + k + 1, b + 4 + k, b + 5 + k); }
    galho(F, o, a, inc, raio * 1.1, raio * 0.42 + 0.15, 0.25, 0.3, lod ? 1 : 2, lod ? 0 : 0.2, 0.55, 1.1, m); galho(F, o, a + 0.15, inc * 0.8, raio, raio * 0.4 + 0.12, 0.35, 1.45, lod ? 1 : 2, 0, 0.55, 1.05, m);
    if (!lod) for (let k = 0; k < 3; k++) { const s = 0.35 + k * 0.22, q = o.clone().add(V3(Math.cos(a) * e * s * 1.5, raio * Math.sin(inc) * s, Math.sin(a) * e * s * 1.5)); galho(F, q, a + (k % 2 ? 1 : -1) * rr(0.7, 1.3), rr(-0.1, 0.6), raio * 0.7, raio * 0.27, 0.4, rr(-0.8, 0.8), 1, 0, 0.62, 1.12, m); } }
  return [T.geo(), F.geo()];
}
const VENTO = `
  #ifdef USE_INSTANCING
  float fz=instanceMatrix[3].x*.35+instanceMatrix[3].z*.27;float bl=position.y*position.y*.0011;
  transformed.x+=(sin(uTime*1.1+fz)+.4*sin(uTime*2.7+fz*2.))*bl;transformed.z+=cos(uTime*.9+fz)*bl*.7;
  #ifdef FOLHA
  float rm=length(position.xz);transformed.y+=sin(uTime*2.1+fz*3.+position.x*2.+position.z*3.)*.03*rm;
  #endif
  #endif`;
// recorte nítido em qualquer distância e luz suave, sem lado escuro nas cartelas
export function folha(cen, nome, key) {
  const t = cen.tex[nome], m = new THREE.MeshLambertMaterial({ map: t?.cor || null, color: t?.cor ? '#ffffff' : '#3d5226', alphaTest: 0.36, side: THREE.DoubleSide, vertexColors: true }); m.defines = { FOLHA: 1 };
  return tune(m, key, (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>' + VENTO); s.uniforms.uSun = U.uSun; s.uniforms.uGelo = U.uGelo; s.uniforms.uPlayer = U.uPlayer;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSun,uPlayer;uniform float uGelo;').replace('#include <color_fragment>', '#include <color_fragment>\nif(uGelo>0.){float lm=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=mix(diffuseColor.rgb*.45,vec3(.62,.7,.82),smoothstep(.10,.34,lm)*uGelo*.9);}').replace('#include <alphatest_fragment>', `
      { vec2 tx=vMapUv*1024.;float md=.5*log2(max(dot(dFdx(tx),dFdx(tx)),dot(dFdy(tx),dFdy(tx))));diffuseColor.a*=1.+max(0.,md)*.28;}
      { vec3 pj=uPlayer+vec3(0.,1.1,0.)-cameraPosition;float kj=clamp(dot(vFogW,pj)/max(dot(pj,pj),.01),0.,.93),dj=length(vFogW-pj*kj);if(dj<.7+.75*fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584)))))discard; } /* ramos entre a câmera e o jogador se abrem */
      if(diffuseColor.a<alphaTest||length(vViewPosition)<1.15)discard;diffuseColor.rgb*=vec3(1.08,.9,.98)*GANHO;`.replace('GANHO', key === 'ramo' ? '2.7' : '1.45').replace(/\{ vec2 tx[^}]*\}/, (x) => (t?.cor ? x : '')))
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=1.85;') /* luz que atravessa a copa: mata cheia sem breu */
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);normal=normalize(normal+(viewMatrix*vec4(uSun,0.)).xyz*.22);vec3 nonPerturbedNormal=normal;');
  });
}
const VISTAS = 8;
function imagens(cen, lista) { // fotografa cada árvore de 8 lados para a versão distante
  const r = cen.renderer, W = 192, H = 384, rt = new THREE.WebGLRenderTarget(W * VISTAS, H * lista.length, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cena = new THREE.Scene(), ant = [r.getRenderTarget(), r.getClearColor(new THREE.Color()), r.getClearAlpha(), r.autoClear, r.shadowMap.autoUpdate]; r.shadowMap.autoUpdate = false; r.autoClear = false; r.setRenderTarget(rt); r.setClearColor('#000000', 0); r.clear();
  lista.forEach(({ geos, mats, alt, raio, fundo, ganho }, k) => { const g = new THREE.Group(); geos.forEach((q, i) => { const f = i === 1, m = new THREE.MeshBasicMaterial({ map: mats[i].map, vertexColors: true, side: f ? THREE.DoubleSide : THREE.FrontSide, alphaTest: f ? 0.3 : 0, color: mats[i].map ? new THREE.Color(1, 1, 1).multiplyScalar(f ? ganho : 1) : mats[i].color.clone(), fog: false }); g.add(new THREE.Mesh(q, m)); }); cena.add(g);
    const c = new THREE.OrthographicCamera(-raio, raio, alt, 0, -30, 60); for (let v = 0; v < VISTAS; v++) { const a = v / VISTAS * Math.PI * 2; c.position.set(Math.sin(a), 0, Math.cos(a)).multiplyScalar(20); c.lookAt(0, 0, 0); c.updateMatrixWorld(); rt.viewport.set(v * W, k * H, W, H); rt.scissor.copy(rt.viewport); rt.scissorTest = true; r.setRenderTarget(rt); r.setClearColor(fundo, 0); r.clear(); r.render(cena, c); } cena.remove(g); });
  rt.scissorTest = false; r.setRenderTarget(ant[0]); r.setClearColor(ant[1], ant[2]); r.autoClear = ant[3]; r.shadowMap.autoUpdate = ant[4]; return rt.texture;
}
function materialImagem(map, n) {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.35 });
  return tune(m, 'imagem', (s) => { s.uniforms.uSun = U.uSun; s.uniforms.uGelo = U.uGelo; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGelo;').replace('#include <color_fragment>', '#include <color_fragment>\nif(uGelo>0.){float lm=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=mix(diffuseColor.rgb*.45,vec3(.62,.7,.82),smoothstep(.10,.34,lm)*uGelo*.9);}');
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aT;varying vec2 vQ;varying vec3 vNi;').replace('#include <uv_vertex>', `
      vec3 ip=instanceMatrix[3].xyz;vec2 pc=normalize(cameraPosition.xz-ip.xz);float es=length(instanceMatrix[1].xyz);
      float an=atan(pc.x,pc.y)-atan(instanceMatrix[2].x,instanceMatrix[2].z);float vi=mod(floor(an/6.28318*${VISTAS}.+.5),${VISTAS}.);
      vec3 dr=vec3(pc.y,0.,-pc.x);vQ=vec2(position.x,position.y);vMapUv=vec2((vi+position.x*.5+.5)/${VISTAS}.,(aT.x+position.y)/${n}.);vNi=dr*position.x*.75+vec3(pc.x,.55,pc.y)*.6;`)
      .replace('#include <project_vertex>', 'vec4 mvPosition=viewMatrix*vec4(ip+dr*position.x*aT.y*es+vec3(0.,position.y*aT.z*es,0.),1.);gl_Position=projectionMatrix*mvPosition;')
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition=vec4(ip+vec3(0.,1.,0.),1.);').replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\ntransformedNormal=(viewMatrix*vec4(normalize(vNi),0.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec4 im=texture2D(map,vMapUv);diffuseColor.rgb*=vec3(1.06,.92,.98)*im.rgb/max(im.a,.25);diffuseColor.a=im.a;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=1.85;');
  });
}

// ---------- floresta com nível por distância ----------
export class Floresta {
  constructor(cena, cen, arvores, pedras, altura, { base, longe = [18, 52], mais = [] } = {}) { // base: outra floresta de quem se aproveitam as formas
    this.cam = new THREE.Vector3(1e9, 0, 0); this.tipos = []; const cas = base?.mats[0] || tune(cen.de('casca').clone(), 'tronco', TR), bet = base?.mats[1] || tune(cen.de('betula').clone(), 'tronco', TR), ram = base?.mats[2] || folha(cen, 'ramo', 'ramo'), fol = base?.mats[3] || folha(cen, 'folhagem', 'folhagem'); this.mats = [cas, bet, ram, fol]; this.formas = base?.formas || []; this.rochas = base?.rochas || [];
    const def = [[(l) => abeto(11, 2.7, l), [cas, ram], 11.4, 3.3, '#1d2c12', 2.7], [(l) => abeto(14.5, 2.9, l), [cas, ram], 15, 3.5, '#1d2c12', 2.7], [(l) => betula(8, l), [bet, fol], 9, 2.9, '#8a6218', 1.45]]; const lista = [];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const dados = (l, eh) => { const M = new Float32Array(l.length * 16), C = new Float32Array(l.length * 3); l.forEach((t, i) => { e.set(eh ? rr(-0.4, 0.4) : rr(-0.035, 0.035), rnd() * 6.283, eh ? rr(-0.4, 0.4) : rr(-0.035, 0.035)); q.setFromEuler(e); m4.compose(new THREE.Vector3(t.x, altura(t.x, t.z) - (eh ? 0.22 : 0.05) * t.s, t.z), q, new THREE.Vector3(t.s, t.s * (eh ? rr(0.6, 0.9) : rr(0.9, 1.15)), t.s)); m4.toArray(M, i * 16); C.set(t.tint, i * 3); }); return { M, C, n: l.length }; };
    const inst = (geo, mat, n, sombra) => { const im = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n) * 3), 3); im.count = 0; im.frustumCulled = false; im.castShadow = sombra; im.receiveShadow = true; cena.add(im); return im; };
    const gImg = new THREE.PlaneGeometry(2, 1); gImg.translate(0, 0.5, 0);
    def.forEach(([f, mats, alt, raio, fundo, ganho], k) => { const l = arvores.filter((t) => t.kind === k), d = dados(l), [g0, g1] = this.formas[k] ||= [f(0), f(1)]; lista.push({ geos: g0, mats, alt, raio, fundo, ganho }); this.tipos.push({ ...d, dist: longe, niveis: [g0.map((g, i) => inst(g, mats[i], d.n, true)), g1.map((g, i) => inst(g, mats[i], d.n, true))], k, alt, raio, nv: new Int8Array(d.n) }); });
    const img = this.img = base?.img || materialImagem(imagens(cen, lista), lista.length); for (const t of this.tipos) { const g = gImg.clone(), a = new Float32Array(Math.max(1, t.n) * 4); for (let i = 0; i < t.n; i++) a.set([t.k, t.raio, t.alt, 0], i * 4); g.setAttribute('aT', new THREE.InstancedBufferAttribute(a, 4)); t.niveis.push([inst(g, img, t.n, false)]); }
    for (let k = 0; k < 4; k++) { const l = pedras.filter((_, i) => i % 4 === k), d = dados(l, true), s = k + 3, [r0, r1] = this.rochas[k] ||= [rocha(9, s), rocha(3, s)]; this.tipos.push({ ...d, pedra: true, dist: [20, 1e9], nv: new Int8Array(d.n), niveis: [[inst(r0, cen.pedra(), d.n, true)], [inst(r1, cen.pedra(), d.n, true)]] }); }
    for (const { lista: l, geos, mats, some } of mais) { const d = dados(l); this.tipos.push({ ...d, dist: [some], nv: new Int8Array(d.n), niveis: [geos.map((g, i) => inst(g, mats[i], d.n, false)), []] }); } // mato rasteiro: some ao longe
  }
  quadro(p, forcar) { const q = U.uDet.value > 0.5 ? 1 : 0.6; // só redistribui quando a câmera andou
    if (!forcar && this.cam.distanceToSquared(p) < 6) return; this.cam.copy(p);
    for (const t of this.tipos) { const c = t.niveis.map(() => 0);
      for (let i = 0; i < t.n; i++) { const o = i * 16, d = Math.hypot(t.M[o + 12] - p.x, t.M[o + 13] - p.y, t.M[o + 14] - p.z) / (t.pedra ? Math.max(0.5, t.M[o + 5]) : 1), a = t.nv[i]; let n = 0; while (n < t.niveis.length - 1 && d > t.dist[n] * q + (a > n ? -2 : 2)) n++; t.nv[i] = n; const k = c[n]++; for (const im of t.niveis[n]) { const A = im.instanceMatrix.array; for (let j = 0; j < 16; j++) A[k * 16 + j] = t.M[o + j]; const C = im.instanceColor.array; C[k * 3] = t.C[i * 3]; C[k * 3 + 1] = t.C[i * 3 + 1]; C[k * 3 + 2] = t.C[i * 3 + 2]; } }
      t.niveis.forEach((l, n) => l.forEach((im) => { im.count = c[n]; im.visible = c[n] > 0; for (const a of [im.instanceMatrix, im.instanceColor]) { a.clearUpdateRanges(); a.addUpdateRange(0, c[n] * a.itemSize); a.needsUpdate = true; } })); }
  }
}
// samambaia: folhas em arco; moita: ramos curtos e cheios
export function samambaia() { const F = new Malha(), T = new Malha(); for (let k = 0; k < 9; k++) galho(F, V3(0, 0.02, 0), k * 0.72 + rr(-0.2, 0.2), rr(0.75, 1.1), rr(0.62, 0.9), rr(0.13, 0.18), rr(0.55, 0.75), rr(-0.25, 0.25), 3, 0.2, 0.45, 1.5, V3(0, -0.4, 0)); return F.geo(); }
export function moita() { const F = new Malha(); for (let k = 0; k < 14; k++) { const h = rr(0.05, 0.5); galho(F, V3(rr(-0.15, 0.15), h, rr(-0.15, 0.15)), k * 2.4, rr(0.1, 1.1), rr(0.45, 0.75), rr(0.22, 0.32), 0.3, rr(-0.8, 0.8), 2, 0.1, 0.5, 1.15, V3(0, 0.1, 0)); } return F.geo(); }
const TR = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>' + VENTO).replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb*=dot(instanceColor.rgb,vec3(.333))/max(instanceColor.rgb,vec3(.01));\n#endif'); s.uniforms.uPlayer = U.uPlayer;
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uPlayer;').replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n{ vec3 pj=uPlayer+vec3(0.,1.1,0.)-cameraPosition;float kj=clamp(dot(vFogW,pj)/max(dot(pj,pj),.01),0.,.93),dj=length(vFogW-pj*kj);if(dj<.7+.75*fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584)))))discard; }'); };

// ---------- capim: tufos com textura em volta do jogador ----------
export function capim(cen, qtd) {
  const R = 74, n = Math.max(1, Math.round(qtd / 3.4)), g = new THREE.InstancedBufferGeometry(), p = [], id = [];
  for (let k = 0; k < 2; k++) { const b = p.length / 3; for (let j = 0; j <= 2; j++) for (const x of [-1, 1]) p.push(x, j / 2, k); for (let j = 0; j < 2; j++) { const q = b + j * 2; id.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.filter((_, i) => i % 3 < 2), 2)); g.setIndex(id);
  const o = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) o[i] = Math.random() * (i % 4 < 2 ? R : 1); g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
  const t = cen.tex.capim, m = tune(new THREE.MeshLambertMaterial({ map: t?.cor || null, color: t?.cor ? '#fff' : '#5a6b2e', side: THREE.DoubleSide, alphaTest: 0.34 }), 'capim', (s) => {
    s.uniforms.uMap = U.uMap; s.uniforms.uOrg = U.uOrg; s.uniforms.uVerde = U.uVerde; s.uniforms.uPlayer = U.uPlayer;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aO;uniform vec4 uVerde;uniform float uTime;uniform vec3 uPlayer;varying vec3 vC,vB;varying vec2 vG;${NOISE}${MAPFN}`)
      .replace('#include <begin_vertex>', `
      vec2 w=uPlayer.xz+mod(aO.xy-uPlayer.xz,${R}.)-${R / 2}.;float dp=distance(w,uPlayer.xz);vec3 transformed=vec3(w.x,-60.,w.y);vC=vec3(1.);vB=vec3(0.);vG=vec2(0.);
      if(dp<${R / 2}.){
      vec4 L=land(w);float hx=land(w+vec2(1,0)).r-L.r,hz=land(w+vec2(0,1)).r-L.r,cl=fb(w*.22),tp=vn(w*.35+40.);
      float sc=smoothstep(.5,.16,L.g+aO.z*.12)*smoothstep(1.9,3.,L.r+cl)*smoothstep(uVerde.w*1.25,uVerde.w,L.r)*smoothstep(.8,.5,length(vec2(hx,hz)))*smoothstep(${R / 2}.,${R / 2 - 12}.,dp);
      float copa=smoothstep(.2,.7,L.b);float fet=step(.35,copa)*step(aO.z,.16);sc*=mix(1.,step(aO.z,.4),copa);
      float cel=fet>.5?3.:tp>.7?2.:cl+aO.z*.25>.56?0.:1.;
      float ht=(cel==1.?.68:cel==0.?.8:cel==2.?.84:.72)*(.72+.48*aO.z)*(.72+.5*cl)*sqrt(sc)*smoothstep(.1,.55,sc),lg=(cel==3.?.62:.5)*(.75+.5*aO.w)*sqrt(sc);lg=min(lg,ht*1.05);vB=vec3(position.xy,aO.w); // tufo pequeno é pequeno por inteiro: não vira tira deitada no chão
      float an=aO.w*6.283+position.z*1.571;vec2 dir=vec2(cos(an),sin(an));float t=position.y;
      float wind=(fb(w*.09+uTime*.35)-.4)*1.1+.09*sin(uTime*2.7+aO.z*20.);vec2 push=(w-uPlayer.xz)/max(dp,.05)*smoothstep(1.2,.25,dp)*.7;
      transformed=vec3(w.x+dir.x*position.x*lg,L.r-.05+t*ht+dot(dir,vec2(hx,hz))*position.x*lg,w.y+dir.y*position.x*lg);transformed.xz+=(vec2(.8,.45)*wind+push)*ht*t*t;transformed.y-=ht*t*smoothstep(1.2,.2,dp)*.45;if(sc<.03)transformed.y=-60.;
      vec2 cq=vec2(mod(cel,2.),floor(cel*.5));vG=(cq+vec2(position.x*.49+.5,1.-t*.985))*.5;
      float big=fb(w*.035);vC=mix(vec3(1.2,1.34,.98),vec3(1.7,1.62,1.08),smoothstep(.3,.65,big+aO.z*.12-.06))*(.5+.65*t)*(.85+.3*aO.w)*mix(vec3(1.),vec3(.98,1.4,.92),L.b)*mix(vec3(.86,.93,.78),vec3(1.),t)*uVerde.rgb;}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC,vB;varying vec2 vG;').replace('#include <map_fragment>', `
      #ifdef USE_MAP
      diffuseColor=texture2D(map,vG);vec2 tx=vG*1024.;float md=.5*log2(max(dot(dFdx(tx),dFdx(tx)),dot(dFdy(tx),dFdy(tx))));diffuseColor.a*=1.+max(0.,md)*.3;
      float fx=vB.x*(7.-1.6*vB.y)+vB.z*9.,fl=floor(fx);if(vB.y<.03+.13*fract(sin(fl*7.3+vB.z*23.)*917.3)||vB.y>1.2-1.05*vB.x*vB.x+.3*(fract(sin(fl*12.9+vB.z*40.)*437.5)-.5)-abs(fx-fl-.5)*.7*vB.x*vB.x)discard; // as pontas do tufo abrem em folhas, sem corte reto, e o pé é desigual
      #endif
      `).replace('#include <color_fragment>', 'diffuseColor.rgb*=vC;').replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; return mesh;
}
