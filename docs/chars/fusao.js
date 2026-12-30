// Fluidez: um esqueleto por personagem, peças do mesmo material num só desenho, sombra numa malha única e moradores distantes desenhados em bloco. O aspecto é o mesmo; só cai o número de ordens para a placa de vídeo.
import * as THREE from 'three';

// ---------- fatias de trabalho ----------
export const FOLGA = { ms: 24 }; let inicio = 0, vez = null, cota = 24; // ms: quanto o trabalho de fundo pode gastar por quadro (muito no carregamento, pouco em jogo)
const proximo = () => vez ||= new Promise((ok) => { let ja = false; const f = () => { if (ja) return; ja = true; vez = null; const t = performance.now(); cota = FOLGA.ms > 10 ? FOLGA.ms : Math.min(16, Math.max(FOLGA.ms, (t - inicio) * 0.2)); /* quadro demorado rende uma fatia maior: o trabalho não fica para trás em máquina lenta */ inicio = t; ok(); }; if (FOLGA.ms > 12) setTimeout(f, 0); else requestAnimationFrame(f); setTimeout(f, 120); });
export const folga = async () => { if (!inicio) inicio = performance.now(); while (performance.now() - inicio > cota) await proximo(); }; // devolve a vez ao quadro quando já trabalhou demais

// lê um atributo inteiro já como número comum: o mesmo resultado de getX, getY..., sem uma chamada por número
const ESCALA = new Map([[Int8Array, 127], [Uint8Array, 255], [Int16Array, 32767], [Uint16Array, 65535]]);
export function ler(a) {
  const k = a.itemSize, n = a.count, d = a.isInterleavedBufferAttribute, l = d ? a.data.array : a.array, p = d ? a.data.stride : k, z = d ? a.offset : 0, e = a.normalized && ESCALA.get(l.constructor), o = new Float32Array(n * k); if (l.constructor === Uint16Array && a.isFloat16BufferAttribute) { for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) o[i * k + j] = a.getComponent(i, j); return o; }
  if (e) for (let i = 0, q = z, w = 0; i < n; i++, q += p) for (let j = 0; j < k; j++) o[w++] = Math.max(l[q + j] / e, -1); else if (p === k) o.set(l.subarray(z, z + n * k)); else for (let i = 0, q = z, w = 0; i < n; i++, q += p) for (let j = 0; j < k; j++) o[w++] = l[q + j]; return o;
}
{ const p = THREE.SkinnedMesh.prototype, antes = p.normalizeSkinWeights; p.normalizeSkinWeights = function () { // a mesma conta do Three.js, direto nos inteiros do arquivo
  const a = this.geometry.attributes.skinWeight, l = a.isInterleavedBufferAttribute ? a.data.array : a.array, e = a.normalized && ESCALA.get(l.constructor); if (!e || l instanceof Int8Array || l instanceof Int16Array) return antes.call(this); const p = a.isInterleavedBufferAttribute ? a.data.stride : 4; let q = a.isInterleavedBufferAttribute ? a.offset : 0;
  for (let i = 0; i < a.count; i++, q += p) { const s = l[q] + l[q + 1] + l[q + 2] + l[q + 3]; if (s === e) continue; if (!s) { l[q] = e; continue; } for (let j = 0; j < 4; j++) l[q + j] = Math.round(l[q + j] / s * e); } }; }

// ---------- volume de recorte ----------
{ const C = new WeakMap(), p = THREE.SkinnedMesh.prototype, antes = p.computeBoundingSphere; p.computeBoundingSphere = function () { const c = C.get(this.geometry); if (c) { this.boundingSphere = c.clone(); return; } antes.call(this); const s = this.boundingSphere.clone(); s.radius *= 1.15; C.set(this.geometry, s); }; } // medido uma vez por modelo, e não a cada bicho que aparece

// ---------- esqueleto ----------
const mudar = (P, e) => { for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; P[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; } }; // leva os pontos pela matriz
const REP = new Map(); // matrizes de repouso já vistas: arquivos do mesmo corpo passam a usar exatamente as mesmas
export async function endireitar(g) { // a compactação do arquivo guarda a escala de cada peça nas matrizes dos ossos; aqui ela volta para os vértices e todas as peças podem dividir um esqueleto
  g.scene.updateMatrixWorld(true); const feito = new Map(), D = new THREE.Matrix4(), T = new THREE.Matrix4();
  const L = []; g.scene.traverse((o) => { if (o.isSkinnedMesh) L.push(o); });
  for (const o of L) { await folga();
    if (o.geometry.morphAttributes.position) continue; const s = o.skeleton, G = o.geometry; D.multiplyMatrices(s.bones[0].matrixWorld, s.boneInverses[0]); const e = D.elements; if (Math.abs(e[1]) + Math.abs(e[2]) + Math.abs(e[4]) + Math.abs(e[6]) + Math.abs(e[8]) + Math.abs(e[9]) > 1e-3 * e[0]) continue; let torta = false;
    for (let i = 1; i < s.bones.length && !torta; i++) { T.multiplyMatrices(s.bones[i].matrixWorld, s.boneInverses[i]); for (let k = 0; k < 16; k++) if (Math.abs(T.elements[k] - e[k]) > 2e-3) torta = true; } if (torta) continue; // a pose do arquivo não é a de repouso: fica como está
    const antes = feito.get(G); if (antes) { for (let k = 0; k < 16; k++) if (Math.abs(antes[k] - e[k]) > 1e-5) torta = true; if (torta) continue; }
    else { feito.set(G, [...e]); const P = ler(G.attributes.position); mudar(P, e); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.boundingBox = G.boundingSphere = null; }
    const inv = s.bones.map((b) => b.matrixWorld.clone().invert()), k = s.bones.map((b, i) => b.name + inv[i].elements.map((x) => Math.round(x * 500)).join()).join('|'); if (!REP.has(k)) REP.set(k, inv); s.boneInverses = REP.get(k); s.dispose(); // o arquivo não usa mais a textura antiga
    o.boundingBox = o.boundingSphere = null;
  }
  return g;
}

// ---------- junção de peças ----------
const N3 = new THREE.Matrix3(), V = new THREE.Vector3(), meio = THREE.DataUtils.toHalfFloat;
class Saco { // geometria que cresce peça a peça
  constructor(nv, ni, cheio) { this.v = this.i = 0; this.P = new Float32Array(nv * 3); this.O = new Uint8Array(nv * 4); this.W = new Uint16Array(nv * 4); this.I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); if (cheio) { this.N = new Int16Array(nv * 4); this.U = new Float32Array(nv * 2); this.C = new Uint16Array(nv * 4); } }
  *por(g, M, cor, osso) { // M leva ao espaço de repouso; osso >= 0: peça rígida presa a um osso só. Para a cada tanto de pontos
    const a = g.attributes, n = a.position.count, b = this.v, FAT = 1500, P = ler(a.position); if (M) { N3.getNormalMatrix(M); mudar(P, M.elements); } this.P.set(P, b * 3); const n3 = [...N3.elements]; /* outra peça pode usar N3 enquanto esta espera a vez */
    if (osso >= 0) { this.O.fill(0, b * 4, (b + n) * 4); this.W.fill(0, b * 4, (b + n) * 4); for (let i = b * 4; i < (b + n) * 4; i += 4) { this.O[i] = osso; this.W[i] = 65535; } } else { this.O.set(ler(a.skinIndex), b * 4); const w = ler(a.skinWeight); for (let i = 0; i < n * 4; i++) this.W[b * 4 + i] = w[i] * 65535 + 0.5; } yield;
    if (this.N) { const r = cor.r, gg = cor.g, bb = cor.b, um = meio(1), R = meio(r), G = meio(gg), B = meio(bb), N = ler(a.normal), C = cor.vc && a.color ? ler(a.color) : null, ck = C && a.color.itemSize; if (a.uv) this.U.set(ler(a.uv), b * 2);
      for (let i = 0; i < n; i++) { const q = (b + i) * 4; let x = N[i * 3], y = N[i * 3 + 1], z = N[i * 3 + 2]; if (M) { const u = x, v = y, w = z; x = n3[0] * u + n3[3] * v + n3[6] * w; y = n3[1] * u + n3[4] * v + n3[7] * w; z = n3[2] * u + n3[5] * v + n3[8] * w; } const t = 32767 / (Math.sqrt(x * x + y * y + z * z) || 1); this.N[q] = x * t; this.N[q + 1] = y * t; this.N[q + 2] = z * t; if (C) { this.C[q] = meio(C[i * ck] * r); this.C[q + 1] = meio(C[i * ck + 1] * gg); this.C[q + 2] = meio(C[i * ck + 2] * bb); } else { this.C[q] = R; this.C[q + 1] = G; this.C[q + 2] = B; } this.C[q + 3] = um; if (i % FAT === FAT - 1) yield; } }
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
    this.r = renderer; const s = renderer.shadowMap, antes = s.render; s.render = (luzes, cena, cam) => { if (!luzes.length) return antes.call(s, luzes, cena, cam); const c = luzes[0].target?.position, V = this.V; for (const m of VULTOS) m.visible = true; for (const m of this.sombras) m.visible = !c || V.setFromMatrixPosition(m.parent.matrixWorld).distanceToSquared(c) < 3000; antes.call(s, luzes, cena, cam); for (const m of this.sombras) m.visible = false; for (const m of VULTOS) m.visible = false; };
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
    for (const [mt, ms] of grupos) { const s = new Saco(...soma(ms), true); for (const m of ms) { yield* s.por(m.geometry, M.get(m), B.get(m), O.get(m)); yield; } partes.push([s.geo(), mt]); }
    let sombra = null; if (nivel < 3) { const ms = [...dentro, ...p.malhas.filter((m) => m.userData.quer && m.userData.n < 2 && ROSTO.has(m.userData.slot) && preparar(m))].filter((m) => m.userData.sombra && !(m.material.alphaTest > 0)); if (ms.length) { const s = new Saco(...soma(ms), false); for (const m of ms) { yield* s.por(m.geometry, M.get(m), null, O.get(m)); yield; } sombra = s.geo(); } }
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
  constructor(sis, cena, tempo, alto, larg) { Object.assign(this, { sis, cena, tempo, alto, larg, id: ++nPag, livres: Array.from({ length: CAM }, (_, i) => CAM - 1 - i), blocos: new Map() }); const espera = this.espera = new Map(), tam = larg * alto * 4, t = this.tex = new THREE.DataArrayTexture({ BYTES_PER_ELEMENT: 2, subarray: (a) => espera.get(a / tam) }, larg, alto, CAM); /* só a camada que ainda vai subir fica na memória; o resto mora na placa de vídeo */ t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.onUpdate = () => espera.clear(); }
  async gravar(cam, D, fe) { const d = new Uint16Array(this.larg * this.alto * 4); for (let i = 0; i < D.length;) { const z = Math.min(D.length, i + 16384); for (; i < z; i++) d[i] = meio((i & 3) === 3 ? D[i] * fe : D[i]); await folga(); } this.espera.set(cam, d); this.tex.addLayerUpdate(cam); this.tex.needsUpdate = true; this.sis.fusao?.r?.initTexture(this.tex); } // só a camada desta pessoa vai para a placa, já agora: no primeiro desenho da cidade subiriam todas no mesmo quadro
  bloco(mt, vc) {
    const b = this.sis.mat.branca(mt, 'u' + this.id), base = b || mt, k = base.uuid + (b ? '' : vc); let B = this.blocos.get(k); if (B) return B; let m = base; const { tex, tempo } = this;
    if (!b) { m = mt.clone(); m.onBeforeCompile = mt.onBeforeCompile; m.customProgramCacheKey = mt.customProgramCacheKey; m.side = mt.side; m.envMap = mt.envMap; m.vertexColors = true; this.sis.mat.cache.set('bloco' + m.uuid, m); }
    const antes = m.onBeforeCompile, kv = m.customProgramCacheKey?.() || ''; m.onBeforeCompile = (s, r) => { antes?.call(m, s, r); s.uniforms.uOssos = { value: tex }; s.uniforms.uTempo = tempo; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GLSL).replace('#include <batching_vertex>', '#include <batching_vertex>\naAnim=vec4(batchingMatrix[0][3],batchingMatrix[1][3],batchingMatrix[2][3],batchingMatrix[3][3]);batchingMatrix[0][3]=batchingMatrix[1][3]=batchingMatrix[2][3]=0.;batchingMatrix[3][3]=1.;aCam=int(aOsso.x+.5)/64;mat4 PL=pele();').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=mat3(PL)*objectNormal;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=(PL*vec4(transformed,1.)).xyz;'); }; m.customProgramCacheKey = () => 'bloco' + kv; m.needsUpdate = true;
    const o = new THREE.BatchedMesh(48, 12000, 36000, m); o.perObjectFrustumCulled = o.sortObjects = o.frustumCulled = false; o.receiveShadow = true; o.visible = false; o.name = 'bloco'; this.cena.add(o); this.blocos.set(k, B = { o, nv: 0, ni: 0, tv: 12000, ti: 36000, n: 0, vis: 0, inst: 48, sujo: false }); return B;
  }
  medir(B) { B.o.setGeometrySize(B.tv, B.ti); B.o._visibilityChanged = true; } // o índice pode trocar de 32 para 16 bits: a lista de desenho é refeita
  juntar(B, g) { const a = g.attributes.position.count, b = g.index.count; if (B.nv + a > B.tv || B.ni + b > B.ti) { B.tv = Math.max(B.tv * 2, B.nv + a); B.ti = Math.max(B.ti * 2, B.ni + b); this.medir(B); } B.nv += a; B.ni += b; clearTimeout(this.aperto); this.aperto = setTimeout(() => this.apertar(), 12000); return B.o.addGeometry(g); }
  async apertar() { for (const B of this.blocos.values()) { if (B.fim || B.tv < B.nv * 1.15) continue; await new Promise((ok) => setTimeout(ok, 250)); await folga(); if (B.fim) continue; B.tv = B.nv; B.ti = B.ni; this.medir(B); } } // a vila está completa: devolve a sobra, um bloco de cada vez
  instancia(B, g) { if (B.n + 1 > B.inst) { B.inst *= 2; B.o.setInstanceCount(B.inst); } B.n++; const i = B.o.addInstance(g); B.o.setVisibleAt(i, false); return i; }
}
export class Uniao { // os lotes pequenos de uma cidade
  constructor(sis, cena, tempo) { Object.assign(this, { sis, cena, tempo, pags: [] }); }
  async lote(grupos, clipes, D, fe, larg, alto, max) { // grupos: material -> geometrias soltas no espaço do personagem
    const H = Math.ceil(alto / ALTO) * ALTO; if (H > 4096) return null; let P = this.pags.find((p) => p.livres.length && p.alto === H && p.larg === larg); if (!P) this.pags.push(P = new Pagina(this.sis, this.cena, this.tempo, H, larg)); const cam = P.livres.pop(); await P.gravar(cam, D, fe); await folga(); const partes = []; let tris = 0;
    const juntos = new Map(); for (const [mt, gs] of grupos) { const vc = gs.some((g) => g.vc), B = P.bloco(mt, vc); (juntos.get(B) || juntos.set(B, []).get(B)).push([mt, gs]); }
    for (const [B, l] of juntos) { const todos = l.flatMap(([mt, gs]) => { const c = this.sis.mat.branca(mt, 'u' + P.id) ? mt.color : null; return gs.map((g) => [g, c, mt.vertexColors]); }); let nv = 0, ni = 0; for (const [g] of todos) { nv += g.P.length / 3; ni += g.I.length; } const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), u = new Float32Array(nv * 2), k = new Float32Array(nv * 3), o = new Uint16Array(nv * 4), w = new Uint16Array(nv * 4), I = new Uint32Array(ni); let a = 0, b = 0;
      for (const [g, c, vc] of todos) { await folga(); const q = g.P.length / 3; p.set(g.P, a * 3); n.set(g.N, a * 3); u.set(g.U, a * 2); for (let i = 0; i < q; i++) { for (let j = 0; j < 3; j++) k[(a + i) * 3 + j] = (vc ? g.C[i * 3 + j] : 1) * (c ? (j ? j > 1 ? c.b : c.g : c.r) : 1); for (let j = 0; j < 4; j++) { o[(a + i) * 4 + j] = g.B[i * 4 + j] + cam * 64; w[(a + i) * 4 + j] = g.W[i * 4 + j] * 65535 + 0.5; } } for (let i = 0; i < g.I.length; i++) I[b + i] = g.I[i] + a; a += q; b += g.I.length; }
      const g = new THREE.BufferGeometry(), A = THREE.BufferAttribute; g.setAttribute('position', new A(p, 3)); g.setAttribute('normal', new A(n, 3)); g.setAttribute('uv', new A(u, 2)); g.setAttribute('color', new A(k, 3)); g.setAttribute('aOsso', new A(o, 4)); g.setAttribute('aPeso', new A(w, 4, true)); g.setIndex(new A(I, 1)); const id = P.juntar(B, g); partes.push({ B, id, i: [] }); tris += ni / 3; await folga(); } if (this.sis.adiantar) await Promise.all(partes.map(({ B }) => B.espera ||= this.sis.adiantar([B.o]).catch(() => 0)));
    return new LoteUnido(P, partes, clipes, max, cam, tris);
  }
  descartar() { for (const P of this.pags) { clearTimeout(P.aperto); for (const B of P.blocos.values()) { B.fim = true; B.o.removeFromParent(); B.o.dispose(); } P.tex.dispose(); } this.pags = []; }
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
