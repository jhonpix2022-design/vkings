// Fluidez: um esqueleto por personagem, peças do mesmo material num só desenho, sombra numa malha única e moradores distantes desenhados em bloco. O aspecto é o mesmo; só cai o número de ordens para a placa de vídeo.
import * as THREE from 'three';

// ---------- fatias de trabalho ----------
export const FOLGA = { ms: 24 }; let inicio = 0, vez = null, cota = 24; // ms: quanto o trabalho de fundo pode gastar por quadro (muito no carregamento, pouco em jogo)
const proximo = () => vez ||= new Promise((ok) => { let ja = false; const f = () => { if (ja) return; ja = true; vez = null; const t = performance.now(); cota = FOLGA.ms > 10 ? FOLGA.ms : Math.min(40, Math.max(FOLGA.ms, (t - inicio) * 0.25)); /* quadro demorado rende uma fatia maior: o trabalho não fica para trás em máquina lenta */ inicio = t; ok(); }; if (FOLGA.ms > 12) setTimeout(f, 0); else requestAnimationFrame(f); setTimeout(f, 120); });
export const folga = async () => { if (!inicio) inicio = performance.now(); while (performance.now() - inicio > cota) await proximo(); }; // devolve a vez ao quadro quando já trabalhou demais

// ---------- volume de recorte ----------
{ const C = new WeakMap(), p = THREE.SkinnedMesh.prototype, antes = p.computeBoundingSphere; p.computeBoundingSphere = function () { const c = C.get(this.geometry); if (c) { this.boundingSphere = c.clone(); return; } antes.call(this); const s = this.boundingSphere.clone(); s.radius *= 1.15; C.set(this.geometry, s); }; } // medido uma vez por modelo, e não a cada bicho que aparece

// ---------- esqueleto ----------
const REP = new Map(); // matrizes de repouso já vistas: arquivos do mesmo corpo passam a usar exatamente as mesmas
export function endireitar(g) { // a compactação do arquivo guarda a escala de cada peça nas matrizes dos ossos; aqui ela volta para os vértices e todas as peças podem dividir um esqueleto
  g.scene.updateMatrixWorld(true); const feito = new Map(), D = new THREE.Matrix4(), T = new THREE.Matrix4(), v = new THREE.Vector3();
  g.scene.traverse((o) => {
    if (!o.isSkinnedMesh || o.geometry.morphAttributes.position) return; const s = o.skeleton, G = o.geometry; D.multiplyMatrices(s.bones[0].matrixWorld, s.boneInverses[0]); const e = D.elements; if (Math.abs(e[1]) + Math.abs(e[2]) + Math.abs(e[4]) + Math.abs(e[6]) + Math.abs(e[8]) + Math.abs(e[9]) > 1e-3 * e[0]) return;
    for (let i = 1; i < s.bones.length; i++) { T.multiplyMatrices(s.bones[i].matrixWorld, s.boneInverses[i]); for (let k = 0; k < 16; k++) if (Math.abs(T.elements[k] - e[k]) > 2e-3) return; } // a pose do arquivo não é a de repouso: fica como está
    const antes = feito.get(G); if (antes) { for (let k = 0; k < 16; k++) if (Math.abs(antes[k] - e[k]) > 1e-5) return; }
    else { feito.set(G, [...e]); const a = G.attributes.position, P = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) v.fromBufferAttribute(a, i).applyMatrix4(D).toArray(P, i * 3); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.boundingBox = G.boundingSphere = null; }
    const inv = s.bones.map((b) => b.matrixWorld.clone().invert()), k = s.bones.map((b, i) => b.name + inv[i].elements.map((x) => Math.round(x * 500)).join()).join('|'); if (!REP.has(k)) REP.set(k, inv); s.boneInverses = REP.get(k); s.dispose(); // o arquivo não usa mais a textura antiga
    o.boundingBox = o.boundingSphere = null;
  });
  return g;
}

// ---------- junção de peças ----------
const N3 = new THREE.Matrix3(), V = new THREE.Vector3(), meio = THREE.DataUtils.toHalfFloat;
class Saco { // geometria que cresce peça a peça
  constructor(nv, ni, cheio) { this.v = this.i = 0; this.P = new Float32Array(nv * 3); this.O = new Uint8Array(nv * 4); this.W = new Uint16Array(nv * 4); this.I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); if (cheio) { this.N = new Int16Array(nv * 4); this.U = new Float32Array(nv * 2); this.C = new Uint16Array(nv * 4); } }
  por(g, M, cor, osso, mapa) { // M leva ao espaço de repouso; osso >= 0: peça rígida presa a um osso só
    const a = g.attributes, n = a.position.count, b = this.v; if (M) N3.getNormalMatrix(M);
    for (let i = 0; i < n; i++) { V.fromBufferAttribute(a.position, i); if (M) V.applyMatrix4(M); V.toArray(this.P, (b + i) * 3); const q = (b + i) * 4; if (osso >= 0) { this.O[q] = osso; this.W[q] = 65535; } else for (let k = 0; k < 4; k++) { const j = a.skinIndex.getComponent(i, k); this.O[q + k] = mapa ? mapa[j] : j; this.W[q + k] = a.skinWeight.getComponent(i, k) * 65535 + 0.5; } }
    if (this.N) { const r = cor.r, gg = cor.g, bb = cor.b, um = meio(1), R = meio(r), G = meio(gg), B = meio(bb); for (let i = 0; i < n; i++) { const q = (b + i) * 4; V.fromBufferAttribute(a.normal, i); if (M) V.applyMatrix3(N3); V.normalize(); this.N[q] = V.x * 32767; this.N[q + 1] = V.y * 32767; this.N[q + 2] = V.z * 32767; if (a.uv) { this.U[(b + i) * 2] = a.uv.getX(i); this.U[(b + i) * 2 + 1] = a.uv.getY(i); } if (cor.vc && a.color) { this.C[q] = meio(a.color.getX(i) * r); this.C[q + 1] = meio(a.color.getY(i) * gg); this.C[q + 2] = meio(a.color.getZ(i) * bb); } else { this.C[q] = R; this.C[q + 1] = G; this.C[q + 2] = B; } this.C[q + 3] = um; } }
    const x = g.index; if (x) { const l = x.array, m = l.length; for (let i = 0; i < m; i++) this.I[this.i + i] = l[i] + b; this.i += m; } else { for (let i = 0; i < n; i++) this.I[this.i + i] = i + b; this.i += n; } this.v += n;
  }
  geo() { const g = new THREE.BufferGeometry(), A = THREE.BufferAttribute; g.setAttribute('position', new A(this.P, 3)); g.setAttribute('skinIndex', new A(this.O, 4)); g.setAttribute('skinWeight', new A(this.W, 4, true)); if (this.N) { g.setAttribute('normal', new A(this.N, 4, true)); g.setAttribute('uv', new A(this.U, 2)); g.setAttribute('color', new THREE.Float16BufferAttribute(this.C, 4)); } g.setIndex(new A(this.I, 1)); return g; }
}
const soma = (l) => l.reduce((s, m) => { const g = m.geometry; s[0] += g.attributes.position.count; s[1] += g.index ? g.index.count : g.attributes.position.count; return s; }, [0, 0]);
const MOVEL = new Set(['alca', 'bainha']), ARMAS = ['mao_d', 'mao_e'], UM = new THREE.Matrix4(), ROSTO = new Set(['rosto', 'barba']);
const daPeca = (m) => m.userData.mat0 || m.material; // o inimigo troca os materiais por cópias que piscam; a junção parte sempre do original
export const VOLUME = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 3); // gente nunca é recortada por malha; sem isto o Three.js mediria vértice por vértice
const breu = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });

export const VULTOS = new Set(); // sombra do cenário parado, uma malha por região (cenario/assentar.js)
export class Fusao {
  constructor(sis, renderer) { this.sis = sis; this.feitos = new Map(); this.sombras = new Set(); this.obra = null; this.alvo = new THREE.Vector3(); this.V = new THREE.Vector3(); if (renderer) this.ligar(renderer); }
  ligar(renderer) { // a malha de sombra só existe na hora de desenhar a sombra
    const s = renderer.shadowMap, antes = s.render; s.render = (luzes, cena, cam) => { if (!luzes.length) return antes.call(s, luzes, cena, cam); const c = luzes[0].target?.position, V = this.V; for (const m of VULTOS) m.visible = true; for (const m of this.sombras) m.visible = !c || V.setFromMatrixPosition(m.parent.matrixWorld).distanceToSquared(c) < 3000; antes.call(s, luzes, cena, cam); for (const m of this.sombras) m.visible = false; for (const m of VULTOS) m.visible = false; };
  }
  lista(p) { return p.semFusao ? [] : p.malhas.filter((m) => m.userData.quer && !MOVEL.has(m.userData.slot) && !(ROSTO.has(m.userData.slot) && m.userData.n < 2) && !Array.isArray(m.material) && !m.geometry.morphAttributes.position); }
  chave(p, l) { let k = p.ficha.id; for (const m of l) k += '|' + m.geometry.id + ':' + daPeca(m).id; const r = p.malhas.filter((m) => m.userData.quer && ROSTO.has(m.userData.slot) && m.userData.n < 2); for (const m of r) k += '|r' + (m.userData.base ||= m.geometry).id; return k; }
  vestir(p) { // chamado sempre que as peças visíveis mudam: usa a junção pronta ou entra na fila
    const l = this.lista(p); if (l.length < 3) { this.despir(p); p.sujo = false; return; } const k = this.chave(p, l); if (p.fus?.k === k) { this.esconder(p, l); return; } this.despir(p); const f = this.feitos.get(k); if (f) { this.por(p, f, l); p.sujo = false; } else p.sujo = true;
  }
  esconder(p, l) { for (const m of l) m.visible = false; for (const m of p.malhas) if (ROSTO.has(m.userData.slot) && m.userData.n < 2) m.castShadow = m.material.alphaTest > 0 && !!m.userData.sombra; }
  despir(p) { if (!p.fus) return; const f = p.fus; p.fus = null; for (const m of f.ms) { m.removeFromParent(); this.sombras.delete(m); } f.arma?.dispose(); f.f.usos--; f.f.visto = performance.now(); for (const m of p.malhas) { m.castShadow = !!m.userData.sombra; if (m.userData.quer) m.visible = true; } }
  por(p, f, l) {
    f.usos++; const ms = [], base = p.esqueleto(f.esq), quadril = p.rig.mapa.get('hips'), arma = f.armas ? new THREE.Skeleton([...base.bones, ...ARMAS.map((s) => p.sup?.[s]?.g || quadril)], [...base.boneInverses, UM, UM]) : null, esq = arma || base; /* arma e escudo contam como dois ossos a mais: seguem a mão, a cintura ou o chão */ for (const [g, mat] of f.partes) { const m = new THREE.SkinnedMesh(g, mat); m.bind(esq, new THREE.Matrix4()); m.frustumCulled = false; m.boundingSphere = VOLUME; m.receiveShadow = true; m.castShadow = f.nivel < 3 && mat.alphaTest > 0; m.name = 'fusao'; p.corpo.add(m); ms.push(m); }
    if (f.sombra) { const m = new THREE.SkinnedMesh(f.sombra, breu); m.bind(esq, new THREE.Matrix4()); m.frustumCulled = false; m.boundingSphere = VOLUME; m.castShadow = true; m.visible = false; m.name = 'sombra'; p.corpo.add(m); ms.push(m); this.sombras.add(m); }
    p.fus = { k: f.k, f, ms, arma }; this.esconder(p, l);
  }
  *montar(p, l, k) { // um gerador: para entre uma peça e outra se o quadro já gastou o que podia
    const { mat } = this.sis, sk = l.find((m) => m.isSkinnedMesh)?.skeleton; if (!sk) return null; const ix = new Map(sk.bones.map((b, i) => [b, i])), nb = sk.bones.length; let armas = false; ARMAS.forEach((s, i) => { const g = p.sup?.[s]?.g; if (g) ix.set(g, nb + i); }); const grupos = new Map(), M = new Map(), O = new Map(), B = new Map();
    const preparar = (m) => {
      if (m.isSkinnedMesh) { if (m.skeleton.boneInverses !== sk.boneInverses) { if (m.skeleton.bones.length !== sk.bones.length) return false; const T = new THREE.Matrix4().copy(sk.boneInverses[0]).invert().multiply(m.skeleton.boneInverses[0]), U = new THREE.Matrix4(); for (let i = 1; i < sk.bones.length; i++) { if (m.skeleton.bones[i] !== sk.bones[i]) return false; U.copy(sk.boneInverses[i]).invert().multiply(m.skeleton.boneInverses[i]); for (let q = 0; q < 16; q++) if (Math.abs(U.elements[q] - T.elements[q]) > 4e-3) return false; } M.set(m, T); } O.set(m, -1); return true; }
      let o = m.parent; const R = new THREE.Matrix4(); m.updateMatrix(); R.copy(m.matrix); while (o && !ix.has(o)) { o.updateMatrix(); R.premultiply(o.matrix); o = o.parent; } if (!o) return false; const i = ix.get(o); if (i < nb) R.premultiply(new THREE.Matrix4().copy(sk.boneInverses[i]).invert()); else armas = true; M.set(m, R); O.set(m, i); return true;
    };
    const dentro = l.filter(preparar); if (dentro.length < 3) return null; const cor = (m) => { const o = daPeca(m), b = mat.branca(o, 'f'); return b ? { m: b, c: { r: o.color.r, g: o.color.g, b: o.color.b, vc: o.vertexColors } } : { m: o, c: { r: 1, g: 1, b: 1, vc: o.vertexColors } }; };
    for (const m of dentro) { const c = cor(m); B.set(m, c.c); (grupos.get(c.m) || grupos.set(c.m, []).get(c.m)).push(m); } yield; const partes = [], nivel = Math.min(...l.map((m) => m.userData.n));
    for (const [mt, ms] of grupos) { const s = new Saco(...soma(ms), true); for (const m of ms) { s.por(m.geometry, M.get(m), B.get(m), O.get(m)); yield; } partes.push([s.geo(), mt]); }
    let sombra = null; if (nivel < 3) { const ms = [...dentro, ...p.malhas.filter((m) => m.userData.quer && m.userData.n < 2 && ROSTO.has(m.userData.slot) && preparar(m))].filter((m) => m.userData.sombra && !(m.material.alphaTest > 0)); if (ms.length) { const s = new Saco(...soma(ms), false); for (const m of ms) { s.por(m.geometry, M.get(m), null, O.get(m)); yield; } sombra = s.geo(); } }
    return { k, partes, sombra, nivel, armas, esq: sk, usos: 0, visto: performance.now(), todos: dentro.length === l.length, fora: l.filter((m) => !dentro.includes(m)).map((m) => m.geometry.id) };
  }
  quadro(ms = 2.2) { // trabalho por quadro, sempre com quem está mais perto primeiro
    const t0 = performance.now(); do {
      if (!this.obra) { let p = null; for (const q of this.sis.vivos) if (q.sujo && q.visivel && q.raiz.parent && !q.morto && (!p || (q.dist || 0) < (p.dist || 0))) p = q; if (!p) return; const l = this.lista(p); if (l.length < 3) { p.sujo = false; continue; } const k = this.chave(p, l); if (this.feitos.has(k)) { this.vestir(p); continue; } this.obra = { p, k, it: this.montar(p, l, k) }; }
      const o = this.obra; let r; try { r = o.it.next(); } catch (e) { console.warn('Junção:', e); r = { done: true, value: null }; } if (!r.done) continue; this.obra = null; if (r.value?.todos) { this.feitos.set(o.k, r.value); this.podar(); if (!o.p.morto && o.p.sujo) o.p.mostrar(); } else { o.p.sujo = false; o.p.semFusao = true; if (r.value) this.soltar(r.value); }
    } while (performance.now() - t0 < ms);
  }
  soltar(f) { for (const [g] of f.partes) g.dispose(); f.sombra?.dispose(); }
  podar() { if (this.feitos.size < 90) return; const l = [...this.feitos.values()].filter((f) => !f.usos).sort((a, b) => a.visto - b.visto); for (const f of l.slice(0, 20)) { this.feitos.delete(f.k); this.soltar(f); } }
}

// ---------- moradores distantes em bloco ----------
const GLSL = `attribute vec4 aOsso;attribute vec4 aPeso;uniform highp sampler2DArray uOssos;uniform float uTempo;vec4 aAnim;int aCam;
mat4 ossoEm(float o,float q){int x=int(mod(o+.5,64.))*3,y=int(q+.5);return transpose(mat4(texelFetch(uOssos,ivec3(x,y,aCam),0),texelFetch(uOssos,ivec3(x+1,y,aCam),0),texelFetch(uOssos,ivec3(x+2,y,aCam),0),vec4(0,0,0,1)));}
mat4 peleEm(float q){return ossoEm(aOsso.x,q)*aPeso.x+ossoEm(aOsso.y,q)*aPeso.y+ossoEm(aOsso.z,q)*aPeso.z+ossoEm(aOsso.w,q)*aPeso.w;}
mat4 pele(){float n=abs(aAnim.y),t=max(0.,(uTempo-aAnim.z)*aAnim.w*30.),f=aAnim.y<0.?min(t,n-1.):mod(t,n-1.),a=floor(f);return peleEm(aAnim.x+a)*(1.-(f-a))+peleEm(aAnim.x+min(a+1.,n-1.))*(f-a);}`;
const CAM = 32, ALTO = 1024; let nPag = 0;
class Pagina { // até 32 pessoas diferentes: uma textura em camadas com os gestos e um bloco por material
  constructor(sis, cena, tempo, alto, larg) { Object.assign(this, { sis, cena, tempo, alto, larg, id: ++nPag, livres: Array.from({ length: CAM }, (_, i) => CAM - 1 - i), blocos: new Map() }); const t = this.tex = new THREE.DataArrayTexture(new Uint16Array(larg * alto * CAM * 4), larg, alto, CAM); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.needsUpdate = true; this.nova = true; }
  gravar(cam, D) { const { data } = this.tex.image, tam = this.larg * this.alto * 4; for (let i = 0, o = cam * tam; i < D.length; i++) data[o + i] = meio(D[i]); if (!this.nova) this.tex.addLayerUpdate(cam); this.tex.needsUpdate = true; this.tex.onUpdate = () => { this.nova = false; }; }
  bloco(mt, vc) {
    const b = this.sis.mat.branca(mt, 'u' + this.id), base = b || mt, k = base.uuid + (b ? '' : vc); let B = this.blocos.get(k); if (B) return B; let m = base; const { tex, tempo } = this;
    if (!b) { m = mt.clone(); m.onBeforeCompile = mt.onBeforeCompile; m.customProgramCacheKey = mt.customProgramCacheKey; m.side = mt.side; m.envMap = mt.envMap; m.vertexColors = true; this.sis.mat.cache.set('bloco' + m.uuid, m); }
    const antes = m.onBeforeCompile, kv = m.customProgramCacheKey?.() || ''; m.onBeforeCompile = (s, r) => { antes?.call(m, s, r); s.uniforms.uOssos = { value: tex }; s.uniforms.uTempo = tempo; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GLSL).replace('#include <batching_vertex>', '#include <batching_vertex>\naAnim=vec4(batchingMatrix[0][3],batchingMatrix[1][3],batchingMatrix[2][3],batchingMatrix[3][3]);batchingMatrix[0][3]=batchingMatrix[1][3]=batchingMatrix[2][3]=0.;batchingMatrix[3][3]=1.;aCam=int(aOsso.x+.5)/64;mat4 PL=pele();').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=mat3(PL)*objectNormal;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=(PL*vec4(transformed,1.)).xyz;'); }; m.customProgramCacheKey = () => 'bloco' + kv; m.needsUpdate = true;
    const o = new THREE.BatchedMesh(48, 12000, 36000, m); o.perObjectFrustumCulled = o.sortObjects = o.frustumCulled = false; o.receiveShadow = true; o.visible = false; o.name = 'bloco'; this.cena.add(o); this.blocos.set(k, B = { o, nv: 0, ni: 0, tv: 12000, ti: 36000, n: 0, vis: 0, inst: 48, sujo: false }); return B;
  }
  juntar(B, g) { const a = g.attributes.position.count, b = g.index.count; if (B.nv + a > B.tv || B.ni + b > B.ti) { B.tv = Math.max(B.tv * 2, B.nv + a); B.ti = Math.max(B.ti * 2, B.ni + b); B.o.setGeometrySize(B.tv, B.ti); } B.nv += a; B.ni += b; return B.o.addGeometry(g); }
  instancia(B, g) { if (B.n + 1 > B.inst) { B.inst *= 2; B.o.setInstanceCount(B.inst); } B.n++; const i = B.o.addInstance(g); B.o.setVisibleAt(i, false); return i; }
}
export class Uniao { // os lotes pequenos de uma cidade
  constructor(sis, cena, tempo) { Object.assign(this, { sis, cena, tempo, pags: [] }); }
  async lote(grupos, clipes, D, larg, alto, max) { // grupos: material -> geometrias soltas no espaço do personagem
    const H = Math.ceil(alto / ALTO) * ALTO; if (H > 4096) return null; let P = this.pags.find((p) => p.livres.length && p.alto === H && p.larg === larg); if (!P) this.pags.push(P = new Pagina(this.sis, this.cena, this.tempo, H, larg)); const cam = P.livres.pop(); P.gravar(cam, D); await folga(); const partes = []; let tris = 0;
    const juntos = new Map(); for (const [mt, gs] of grupos) { const vc = gs.some((g) => g.vc), B = P.bloco(mt, vc); (juntos.get(B) || juntos.set(B, []).get(B)).push([mt, gs]); }
    for (const [B, l] of juntos) { const todos = l.flatMap(([mt, gs]) => { const c = this.sis.mat.branca(mt, 'u' + P.id) ? mt.color : null; return gs.map((g) => [g, c, mt.vertexColors]); }); let nv = 0, ni = 0; for (const [g] of todos) { nv += g.P.length / 3; ni += g.I.length; } const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), u = new Float32Array(nv * 2), k = new Float32Array(nv * 3), o = new Uint16Array(nv * 4), w = new Uint16Array(nv * 4), I = new Uint32Array(ni); let a = 0, b = 0;
      for (const [g, c, vc] of todos) { const q = g.P.length / 3; p.set(g.P, a * 3); n.set(g.N, a * 3); u.set(g.U, a * 2); for (let i = 0; i < q; i++) { for (let j = 0; j < 3; j++) k[(a + i) * 3 + j] = (vc ? g.C[i * 3 + j] : 1) * (c ? (j ? j > 1 ? c.b : c.g : c.r) : 1); for (let j = 0; j < 4; j++) { o[(a + i) * 4 + j] = g.B[i * 4 + j] + cam * 64; w[(a + i) * 4 + j] = g.W[i * 4 + j] * 65535 + 0.5; } } for (let i = 0; i < g.I.length; i++) I[b + i] = g.I[i] + a; a += q; b += g.I.length; }
      const g = new THREE.BufferGeometry(), A = THREE.BufferAttribute; g.setAttribute('position', new A(p, 3)); g.setAttribute('normal', new A(n, 3)); g.setAttribute('uv', new A(u, 2)); g.setAttribute('color', new A(k, 3)); g.setAttribute('aOsso', new A(o, 4)); g.setAttribute('aPeso', new A(w, 4, true)); g.setIndex(new A(I, 1)); const id = P.juntar(B, g); partes.push({ B, id, i: [] }); tris += ni / 3; await folga(); }
    return new LoteUnido(P, partes, clipes, max, cam, tris);
  }
  descartar() { for (const P of this.pags) { for (const B of P.blocos.values()) { B.o.removeFromParent(); B.o.dispose(); } P.tex.dispose(); } this.pags = []; }
}
const MT = new THREE.Matrix4();
export class LoteUnido { // mesma interface do lote comum
  constructor(P, partes, clipes, max, cam, tris) { Object.assign(this, { P, partes, clipes, max, cam, tris, n: 0, antes: 0, vaga: [], malhas: [] }); }
  zerar() { this.n = 0; }
  por(x, y, z, yaw, esc, clipe, inicio, vel) { if (this.n >= this.max) return; const i = this.n++, c = this.clipes[clipe] || this.clipes[LoteUnido.LONGE?.[clipe]] || this.clipes.parado, s = Math.sin(yaw) * esc, k = Math.cos(yaw) * esc, una = clipe === 'morte' || clipe === 'ataque1', a = (this.vaga[i] ||= new Float32Array(16)); a[0] = k; a[2] = -s; a[5] = esc; a[8] = s; a[10] = k; a[12] = x; a[13] = y; a[14] = z; a[3] = c.ini; a[7] = una ? -c.n : c.n; a[11] = inicio; a[15] = vel; }
  enviar() {
    if (!this.n && !this.antes) return; for (const p of this.partes) { const { o } = p.B; for (let i = 0; i < this.n; i++) { if (p.i[i] === undefined) p.i[i] = this.P.instancia(p.B, p.id); MT.fromArray(this.vaga[i]); o.setMatrixAt(p.i[i], MT); if (i >= this.antes) { o.setVisibleAt(p.i[i], true); p.B.vis++; } } for (let i = this.n; i < this.antes; i++) { o.setVisibleAt(p.i[i], false); p.B.vis--; } o.visible = p.B.vis > 0; } this.antes = this.n;
  }
  descartar() { this.n = 0; this.enviar(); for (const p of this.partes) { p.B.o.deleteGeometry(p.id); p.B.n -= p.i.length; } this.partes = []; this.P.livres.push(this.cam); }
}
