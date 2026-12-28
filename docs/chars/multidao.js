// Multidões: quem está perto é personagem completo; o resto é desenhado em lote na GPU, com o esqueleto gravado em textura.
import * as THREE from 'three';
import { VIDA_UMA_VEZ } from './gestos.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { Uniao, LoteUnido, folga } from './fusao.js';
export const QUADROS = ['parado', 'caminhada', 'corrida', 'ataque1', 'defesa', 'morte'];
// gestos que, de longe, usam um parecido já gravado
const LONGE = { sentado_fala: 'sentado', sentado_bebe: 'sentado', conversa2: 'conversa1', conta: 'conversa1', caminhada2: 'caminhada', caminhada3: 'caminhada', carrega: 'caminhada', cintura: 'ouve', aquece: 'ouve', balcao: 'ouve', mexe: 'ouve', palma: 'brinda', passeia: 'caminhada', ombro: 'caminhada', agacha: 'varre', olhalonge: 'ouve', coca: 'ouve', limpa: 'ouve', ajeita: 'ouve', bate: 'conversa1', ri: 'conversa1', cajado: 'caminhada', apoia: 'parado', mapa: 'ouve', enxuga: 'ouve' };
LoteUnido.LONGE = LONGE; const ANDA = new Set(['caminhada', 'caminhada2', 'caminhada3', 'passeia', 'ombro', 'carrega', 'cajado', 'corrida']); const UNICA = new Set(['morte', 'ataque1', ...VIDA_UMA_VEZ, 'interacao']);
const GLSL = `attribute vec4 aAnim;attribute vec4 aOsso;attribute vec4 aPeso;uniform highp sampler2D uOssos;uniform float uTempo;
mat4 ossoEm(float o,float q){int x=int(o+.5)*3,y=int(q+.5);return transpose(mat4(texelFetch(uOssos,ivec2(x,y),0),texelFetch(uOssos,ivec2(x+1,y),0),texelFetch(uOssos,ivec2(x+2,y),0),vec4(0,0,0,1)));}
mat4 peleEm(float q){return ossoEm(aOsso.x,q)*aPeso.x+ossoEm(aOsso.y,q)*aPeso.y+ossoEm(aOsso.z,q)*aPeso.z+ossoEm(aOsso.w,q)*aPeso.w;}
mat4 pele(){float n=abs(aAnim.y),t=max(0.,(uTempo-aAnim.z)*aAnim.w*30.),f=aAnim.y<0.?min(t,n-1.):mod(t,n-1.),a=floor(f);return peleEm(aAnim.x+a)*(1.-(f-a))+peleEm(aAnim.x+min(a+1.,n-1.))*(f-a);}`;
const tempo = { value: 0 };

const DANCAS = new Map(); // corpo e estilo → animação já calculada
export class Lote { // todas as cópias distantes de um mesmo personagem
  constructor(cena, malhas, clipes, textura, max) { this.cena = cena; this.malhas = malhas; this.clipes = clipes; this.textura = textura; this.max = max; this.n = 0; this.m = new THREE.Matrix4(); }
  static async criar(sis, cena, id, max = 600, nivel = 3, quadros = QUADROS, livre = false, uniao = null) { // livre: escudo nas costas; uniao: cidade em que este lote é desenhado junto com os outros
    const p = await sis.criar(id, { nivel }); if (!p) return null; p.semFusao = true; p.mostrar(); await Promise.all([...p.pecas.values()].map((x) => x.modelo.pedir(nivel, 4))); p.lod(nivel); if (livre) p.recolher(true, true); await p.preparar(...quadros); await sis.mat.prontas(); p.raiz.updateMatrixWorld(true); await folga();
    const vis = p.malhas.filter((m) => m.visible && !['bainha', 'alca'].includes(m.userData.slot) && !/cilios/.test(m.name)), ossos = p.rig.nos, ix = new Map(ossos.map((o, i) => [o, i])), rep = ossos.map((o) => o.matrixWorld.clone().invert()), grupos = new Map(), v = new THREE.Vector3();
    for (const o of vis) { // junta todas as peças no espaço do personagem em repouso
      const a = o.geometry.attributes, n = a.position.count, P = new Float32Array(n * 3), NR = new Float32Array(n * 3), UV = new Float32Array(n * 2), C = new Float32Array(n * 3).fill(1), B = new Float32Array(n * 4), W = new Float32Array(n * 4), sk = o.isSkinnedMesh && o.skeleton;
      const M = new THREE.Matrix4(); let ref = null; if (sk) M.multiplyMatrices(sk.bones[0].matrixWorld, sk.boneInverses[0]); else { M.copy(o.matrixWorld); ref = o.parent; while (!ix.has(ref)) ref = ref.parent; } const N3 = new THREE.Matrix3().getNormalMatrix(M);
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(M).toArray(P, i * 3); if (a.normal) v.fromBufferAttribute(a.normal, i).applyMatrix3(N3).normalize().toArray(NR, i * 3); if (a.uv) { UV[i * 2] = a.uv.getX(i); UV[i * 2 + 1] = a.uv.getY(i); } if (a.color) { C[i * 3] = a.color.getX(i); C[i * 3 + 1] = a.color.getY(i); C[i * 3 + 2] = a.color.getZ(i); } if (sk) for (let k = 0; k < 4; k++) { B[i * 4 + k] = ix.get(sk.bones[a.skinIndex.getComponent(i, k)]) ?? 0; W[i * 4 + k] = a.skinWeight.getComponent(i, k); } else { B[i * 4] = ix.get(ref); W[i * 4] = 1; } }
      const g = { P, N: NR, U: UV, C, B, W, I: o.geometry.index ? o.geometry.index.array : Uint32Array.from({ length: n }, (_, i) => i), vc: !!a.color };
      const mt = Array.isArray(o.material) ? o.material[0] : o.material; (grupos.get(mt) || grupos.set(mt, []).get(mt)).push(g); await folga();
    }
    const w = ossos.length * 3, corpo = p.ficha.pecas?.corpo, chv = corpo && [corpo, p.estilo, nivel, livre, ossos.length, ...quadros].join(); let feito = DANCAS.get(chv); // quem tem o mesmo corpo dança igual: calcula uma vez e só ajusta à altura
    if (!feito) { const clipes = {}, linhas = [], mm = new THREE.Matrix4(); let q = 0; for (const c of quadros) { const ac = p.acoes.get(p.estilo + '/' + c); if (!ac) continue; const d = ac.getClip().duration, n = Math.max(2, Math.round(d * 30) + 1); clipes[c] = { ini: q, n, dur: d }; p.mx.stopAllAction(); ac.reset().setLoop(THREE.LoopOnce).setEffectiveWeight(1).play(); ac.clampWhenFinished = true; ac.timeScale = 1; for (let i = 0; i < n; i++) { p.mx.setTime(Math.min(i / 30, d - 1e-4)); p.raiz.updateMatrixWorld(true); const L = new Float32Array(w * 4); ossos.forEach((o, k) => { const e = mm.multiplyMatrices(o.matrixWorld, rep[k]).elements; for (let r = 0; r < 3; r++) for (let s = 0; s < 4; s++) L[(k * 3 + r) * 4 + s] = e[s * 4 + r]; }); linhas.push(L); q++; if (!(i & 3)) await folga(); } }
      const D = new Float32Array(w * 4 * q); linhas.forEach((l, i) => D.set(l, i * w * 4)); feito = { D, clipes, q, e: p.escala }; if (chv) DANCAS.set(chv, feito); }
    const { q } = feito, clipes = Object.fromEntries(Object.entries(feito.clipes).map(([k, x]) => [k, { ...x }])), D = feito.D.slice(), fe = p.escala / feito.e; if (Math.abs(fe - 1) > 1e-5) for (let i = 3; i < D.length; i += 4) D[i] *= fe; if (uniao) { const l = await uniao.lote(grupos, clipes, D, w, q, max); if (l) { p.descartar(); return l; } } const tex = new THREE.DataTexture(D, w, q, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
    const anim = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); anim.setUsage(THREE.DynamicDrawUsage); const matriz = new THREE.InstancedBufferAttribute(new Float32Array(max * 16), 16); matriz.setUsage(THREE.DynamicDrawUsage); const ms = [];
    for (const [mt, gs] of grupos) { const g = mergeGeometries(gs.map(solta)); g.setAttribute('aAnim', anim); const m = new THREE.InstancedMesh(g, enxertar(mt, tex), 0); m.instanceMatrix = matriz; m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.customDepthMaterial = enxertar(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), tex, true); cena.add(m); ms.push(m); }
    p.descartar(); const l = new Lote(cena, ms, clipes, tex, max); l.anim = anim; l.matriz = matriz; l.tris = ms.reduce((s, m) => s + m.geometry.index.count / 3, 0); return l;
  }
  zerar() { this.n = 0; }
  por(x, y, z, yaw, esc, clipe, inicio, vel) { if (this.n >= this.max) return; const c = this.clipes[clipe] || this.clipes[LONGE[clipe]] || this.clipes.parado, i = this.n++, s = Math.sin(yaw) * esc, k = Math.cos(yaw) * esc, a = this.matriz.array, o = i * 16; a[o] = k; a[o + 1] = 0; a[o + 2] = -s; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = esc; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = s; a[o + 9] = 0; a[o + 10] = k; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1; const una = clipe === 'morte' || clipe === 'ataque1'; this.anim.array.set([c.ini, una ? -c.n : c.n, inicio, vel], i * 4); }
  enviar() { this.matriz.clearUpdateRanges(); this.anim.clearUpdateRanges(); this.matriz.addUpdateRange(0, this.n * 16); this.anim.addUpdateRange(0, this.n * 4); this.matriz.needsUpdate = this.anim.needsUpdate = true; for (const m of this.malhas) { m.count = this.n; m.visible = this.n > 0; } }
  descartar() { for (const m of this.malhas) { this.cena.remove(m); m.geometry.dispose(); m.material.dispose(); m.customDepthMaterial.dispose(); m.dispose(); } this.textura.dispose(); }
}
const solta = (o) => { const g = new THREE.BufferGeometry(), A = THREE.BufferAttribute; g.setAttribute('position', new A(o.P, 3)); g.setAttribute('normal', new A(o.N, 3)); g.setAttribute('uv', new A(o.U, 2)); g.setAttribute('color', new A(o.C, 3)); g.setAttribute('aOsso', new A(o.B, 4)); g.setAttribute('aPeso', new A(o.W, 4)); g.setIndex([...o.I]); return g; };
function enxertar(mt, tex, prof) {
  const m = mt.clone(), antes = mt.onBeforeCompile, kv = mt.customProgramCacheKey?.() || ''; m.side = mt.side; m.envMap = mt.envMap || null;
  m.onBeforeCompile = (s, r) => { antes?.call(mt, s, r); s.uniforms.uOssos = { value: tex }; s.uniforms.uTempo = tempo; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GLSL).replace('#include <beginnormal_vertex>', 'mat4 PL=pele();\n#include <beginnormal_vertex>\nobjectNormal=mat3(PL)*objectNormal;').replace('#include <begin_vertex>', (prof ? 'mat4 PD=pele();\n' : '') + '#include <begin_vertex>\ntransformed=(' + (prof ? 'PD' : 'PL') + '*vec4(transformed,1.)).xyz;'); };
  m.customProgramCacheKey = () => 'multidao' + (prof ? 'P' : '') + kv; return m;
}

export const novaUniao = (sis, cena) => new Uniao(sis, cena, tempo);
// Gerencia NPCs de cidades e batalhas: decisões em fatias, vizinhança por grade e orçamento de personagens detalhados
export class Populacao {
  constructor(sis, cena, { altura = () => 0, livre = () => true, colidir = () => {}, detalhados = 14, perto = 24, longe = 170 } = {}) { Object.assign(this, { sis, cena, altura, livre, colidir, detalhados, perto, longe, npcs: [], lotes: new Map(), fatia: 0, t: 0, grade: new Map(), prontos: new Map() }); this.f = new THREE.Frustum(); this.m = new THREE.Matrix4(); this.s = new THREE.Sphere(); this.nLote = 0; }
  get uniao() { return this._uniao ||= new Uniao(this.sis, this.cena, tempo); }
  async lote(id, max) { if (!this.lotes.has(id)) this.lotes.set(id, Lote.criar(this.sis, this.cena, id, max, max < 120 ? 2 : 3).then((l) => { if (l) this.prontos.set(id, l); return l; })); return this.lotes.get(id); }
  novo(id, x, z, extra) { const n = { id, x, z, y: this.altura(x, z), yaw: Math.random() * 6.28, clip: 'parado', ini: this.t - Math.random() * 3, vel: 1, esc: 0.94 + Math.random() * 0.12, espera: Math.random() * 6, casa: [x, z], raio: 12, hp: 100, vivo: true, ...extra }; this.npcs.push(n); return n; }
  async cidade(ids, qtd, cx, cz, raio) { const ok = ids.filter((i) => this.sis.corpoDe(i)); if (!ok.length) return 0; await Promise.all(ok.map((i) => this.lote(i, qtd + 8))); for (let k = 0, g = 0; k < qtd && g < qtd * 20; g++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * raio, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; if (!this.livre(x, z)) continue; this.novo(ok[k++ % ok.length], x, z, { modo: 'cidade', raio: Math.min(raio, 14) }); } return qtd; }
  async batalha(idsA, idsB, qtd, cx, cz) { for (const [t, ids] of [[0, idsA], [1, idsB]]) { const ok = ids.filter((i) => this.sis.corpoDe(i)); if (!ok.length) return 0; await Promise.all(ok.map((i) => this.lote(i, qtd * 2 + 8))); const col = Math.ceil(Math.sqrt(qtd * 2.4)); for (let k = 0; k < qtd; k++) this.novo(ok[k % ok.length], cx + (k % col - col / 2) * 1.5 + Math.random() * 0.5, cz + (t ? 1 : -1) * (12 + Math.floor(k / col) * 1.6), { modo: 'batalha', time: t, yaw: t ? Math.PI : 0, recarga: Math.random(), espera: 0 }); } return qtd * 2; }
  falta(n) { return !n.p && !this.prontos.has(n.id); } // o corpo desta pessoa ainda está sendo baixado
  clip(n, c, vel = 1) { if (n.clip !== c) { n.clip = c; n.ini = this.t - (c === 'morte' || c === 'ataque1' ? 0 : Math.random()); n.troca = true; } else if (vel !== n.vel && vel > 0 && n.vel > 0) n.ini = this.t - (this.t - n.ini) * n.vel / vel; n.vel = vel; } // mudar o ritmo não faz o pé saltar
  celula(x, z) { return (Math.floor(x / 4) + 5000) * 10000 + Math.floor(z / 4) + 5000; }
  decidir(n) {
    if (n.modo === 'cidade') { if (n.alvo || this.t < n.espera) return; const a = Math.random() * 6.283, r = Math.random() * n.raio, x = n.casa[0] + Math.cos(a) * r, z = n.casa[1] + Math.sin(a) * r; if (this.livre(x, z)) { n.alvo = [x, z]; n.prazo = this.t + 14; } return; }
    let m = null, md = 1e9; const R = 3, i0 = Math.floor(n.x / 4), j0 = Math.floor(n.z / 4); for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (const o of this.grade.get((i0 + i + 5000) * 10000 + j0 + j + 5000) || []) if (o.vivo && o.time !== n.time) { const d = (o.x - n.x) ** 2 + (o.z - n.z) ** 2; if (d < md) { md = d; m = o; } } // só os vizinhos
    if (!m) { const l = this.vivosPor[1 - n.time]; m = l.length ? l[(Math.random() * l.length) | 0] : null; } n.inimigo = m;
  }
  mover(n, dt) {
    if (!n.vivo) return; let tx, tz, v = 0;
    if (n.modo === 'cidade') { if (!n.alvo) { this.clip(n, 'parado'); return; } [tx, tz] = n.alvo; const d = Math.hypot(tx - n.x, tz - n.z); if (d < 0.5 || this.t > n.prazo) { n.alvo = null; n.espera = this.t + 2 + Math.random() * 7; return; } v = 1.35; this.clip(n, 'caminhada'); }
    else { const e = n.inimigo; if (!e?.vivo) { n.inimigo = null; this.clip(n, 'parado'); return; } tx = e.x; tz = e.z; const d = Math.hypot(tx - n.x, tz - n.z); if (d < 1.7) { n.yaw = Math.atan2(tx - n.x, tz - n.z); if (this.t > n.espera) { n.espera = this.t + 1.3 + Math.random() * 0.9; n.clip = ''; this.clip(n, 'ataque1', 1.2); n.golpe = this.t + 0.45; } else if (n.golpe && this.t > n.golpe) { n.golpe = 0; e.hp -= 14 + Math.random() * 22; if (e.hp <= 0) { e.vivo = false; e.fim = this.t + 9; this.clip(e, 'morte'); } } else if (n.clip === 'ataque1' ? this.t - n.ini > 0.85 : 1) this.clip(n, 'defesa'); return; } v = 3.4; this.clip(n, 'corrida'); }
    const a = Math.atan2(tx - n.x, tz - n.z); let d = a - n.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); n.yaw += d * Math.min(1, dt * 7); n.x += Math.sin(n.yaw) * v * dt; n.z += Math.cos(n.yaw) * v * dt;
    for (const o of this.grade.get(this.celula(n.x, n.z)) || []) if (o !== n && o.vivo) { const ex = n.x - o.x, ez = n.z - o.z, q = ex * ex + ez * ez; if (q < 0.7 && q > 1e-5) { const k = dt * 1.6 / Math.sqrt(q); n.x += ex * k; n.z += ez * k; } } this.colidir(n, 0.35); n.y = this.altura(n.x, n.z);
  }
  atualizar(dt, camera) {
    this.t += dt; tempo.value = this.t; const G = this.grade; G.clear(); this.vivosPor = [[], []]; for (const n of this.npcs) { const k = this.celula(n.x, n.z); let l = G.get(k); if (!l) G.set(k, l = []); l.push(n); if (n.vivo && n.time !== undefined) this.vivosPor[n.time].push(n); }
    const N = 6; this.fatia = (this.fatia + 1) % N; for (let i = this.fatia; i < this.npcs.length; i += N) if (this.npcs[i].vivo) this.decidir(this.npcs[i]); // cada NPC pensa 1 vez a cada 6 quadros
    this.f.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const c = camera.position, vis = [];
    this.npcs = this.npcs.filter((n) => { this.mover(n, dt); n.d = Math.hypot(n.x - c.x, n.z - c.z, n.y + 1 - c.y); if (n.fim && this.t > n.fim) { this.rebaixar(n); return false; } this.s.center.set(n.x, n.y + 1, n.z); this.s.radius = 2; n.vis = !n.oculto && !this.falta(n) && n.d < this.longe && this.f.intersectsSphere(this.s); if (n.vis) vis.push(n); return true; });
    vis.sort((a, b) => a.d - b.d); const escolhidos = new Set(vis.slice(0, this.detalhados).filter((n) => n.d < this.perto)); for (const l of this.prontos.values()) l.zerar(); this.nLote = 0; this.nDet = 0;
    for (const n of this.npcs) if (n.p && !escolhidos.has(n) && (n.d > this.perto * 1.15 || !n.vis || escolhidos.size >= this.detalhados)) this.rebaixar(n);
    for (const n of vis) {
      if (escolhidos.has(n) && !n.p && !n.vindo) { n.vindo = true; this.promover(n); }
      if (n.p) { this.nDet++; const r = n.p.raiz; r.position.set(n.x, n.y, n.z); r.rotation.y = n.yaw; if (n.troca || n.p.dito !== n.clip) { n.p.dito = n.clip; n.troca = false; const p = n.p, c = n.clip; p.tocar(c, { vel: n.vel, fade: 0.28, repetir: !UNICA.has(c) }).then((a) => { if (a && ANDA.has(c) && n.p === p && n.clip === c) { const d = a.getClip().duration; a.time = (((this.t - n.ini) * n.vel) % d + d) % d; } }); } else if (n.p.atual && n.p.querer === n.clip && ANDA.has(n.clip)) n.p.atual.timeScale = n.vel; }
      else { const l = this.prontos.get(n.id); if (l) { l.por(n.x, n.y, n.z, n.yaw, n.esc, n.clip, n.ini, n.vel); this.nLote++; } }
    }
    for (const l of this.prontos.values()) l.enviar();
  }
  async promover(n) { this.livres ||= new Map(); const pool = this.livres.get(n.id); let p = pool?.pop(); if (!p) p = await this.sis.criar(n.id, { nivel: 2 }).catch(() => null); if (!p) { n.vindo = false; return; } this.vestiu?.(n, p); await p.preparar(n.clip); await this.sis.mat.prontas(); n.vindo = false; if (!this.npcs.includes(n) || n.d > this.perto * 1.2) { this.guardar(n.id, p); return; } p.raiz.scale.setScalar(n.esc); p.dito = null; this.cena.add(p.raiz); n.p = p; }
  rebaixar(n) { if (!n.p) return; const p = n.p; n.p = null; p.raiz.removeFromParent(); this.guardar(n.id, p); }
  guardar(id, p) { this.livres ||= new Map(); const l = this.livres.get(id) || this.livres.set(id, []).get(id); if (l.length < 8) { l.push(p); p.visivel = false; } else p.descartar(); }
  limpar() { this.npcs.forEach((n) => this.rebaixar(n)); this.npcs = []; for (const l of this.livres?.values() || []) l.forEach((p) => p.descartar()); this.livres?.clear(); for (const l of this.prontos.values()) l.descartar(); this.prontos.clear(); this.lotes.clear(); this.nLote = this.nDet = 0; }
}
