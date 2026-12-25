// Personagem modular: corpo + peças equipáveis no mesmo esqueleto, com 4 níveis de detalhe trocados pela distância.
import { CORES_PECA } from './catalogo.js';
import * as THREE from 'three';
import { clone as clonar } from 'three/addons/utils/SkeletonUtils.js';
import { Rig, fecharMao, UMA_VEZ, ESTILOS } from './animacao.js';
import { POR_ID } from './catalogo.js';
import { Vida } from './vida.js'; import { Chao } from './chao.js';
export const ESCUDO = 0.72; // tamanho dos escudos em relação ao modelo original (92 cm): 66 cm de lado a lado
const MENOR = new THREE.Matrix4().makeScale(ESCUDO, ESCUDO, 0.95);

// onde cada coisa repousa quando está tudo calmo, em metros a partir do osso: escudo, arco e lança nas costas; espada, machado e faca no cinto, do lado esquerdo
const base3 = (y, z) => { const Y = new THREE.Vector3(...y).normalize(), Z = new THREE.Vector3(...z), X = new THREE.Vector3().crossVectors(Y, Z).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z.crossVectors(X, Y))); };
const giro = (...e) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...e, 'YXZ')), NA_MAO = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
const DESCANSO = { escudo: [0.02, 0.02, -0.145, giro(0.08, Math.PI, 0.35)], arco: [0, 0, -0.16, giro(0.06, 0, 0.55)], lanca: [-0.05, -0.12, -0.15, giro(0.05, 0, 0.3)], lamina: [0.185, 0.17, 0.08, base3([0.1, -0.78, -0.6], [1, 0, 0])], cabo: [0.19, 0.19, 0.02, base3([-0.06, 0.94, 0.3], [-1, 0, 0])] };
const couro = new THREE.MeshStandardMaterial({ color: '#3a2415', roughness: 0.78 }), tipoDe = (n) => /^(escudo|arco|lanca)/.exec(n)?.[1] || (/^(espada|faca)/.test(n) ? 'lamina' : 'cabo');

export const SOCKET = { rosto: 'head', cabelo: 'head', barba: 'head', elmo: 'head', torso: 'chest', capa: 'chest', costas: 'chest', cintura: 'hips', bracos: 'lowerArmL', pernas: 'hips', pes: 'footL', costas_arma: 'chest', cinto_arma: 'hips', mao_d: 'handR', mao_e: 'handL' };
const ESCONDE = { rosto: /corpo_cabeca/i, torso: /corpo_torso/i, bracos: /corpo_bracos/i, pernas: /corpo_pernas/i, pes: /corpo_pes/i, elmo: /^$/ };
const SENTA = /^sent|rema|leme|nada|boia|morte/; // posturas em que os pés não procuram o chão
export const DIST = [11, 26, 55]; // metros em que o detalhe cai para o nível 1, 2 e 3

// Um arquivo (com seus LODs), compartilhado por todos os personagens que o usam
class Modelo {
  constructor(at, reg) { this.at = at; this.urls = reg.lods.map((l) => l.url); this.info = reg; this.g = []; this.clipes = reg.clipes; this.donos = new Set(); }
  async pedir(n, prio = 0) { n = Math.min(n, this.urls.length - 1); if (this.g[n]) return n; if (!this.urls[n]) return n; const g = await this.at.pedir(this.urls[n], prio); if (!this.g[n]) { this.g[n] = g; for (const d of this.donos) d.anexar(this, n); } return n; }
  entrar(d) { if (!this.donos.size) this.urls.forEach((u) => u && this.at.reter(u)); this.donos.add(d); } sair(d) { this.donos.delete(d); if (!this.donos.size) this.urls.forEach((u) => u && this.at.soltar(u)); }
}

export class Personagem {
  constructor(sis, ficha, modelo) {
    this.sis = sis; this.ficha = ficha; this.raiz = new THREE.Group(); this.raiz.name = ficha.id; this.raiz.userData.personagem = this; this.pecas = new Map(); this.malhas = []; this.nivel = -1; this.acoes = new Map(); this.esqs = new Map(); this.resto = 0; this.salto = 0; this.estilo = ficha.estilo || 'desarmado'; this.visivel = true;
    const n0 = modelo.g.findIndex(Boolean), corpo = clonar(modelo.g[n0].scene); corpo.updateMatrixWorld(true);
    const cx = new THREE.Box3(), b = new THREE.Box3(); corpo.traverse((o) => { if (o.isMesh) { if (o.isSkinnedMesh) { o.skeleton.update(); o.computeBoundingBox(); b.copy(o.boundingBox); } else { o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox); } cx.union(b.applyMatrix4(o.matrixWorld)); } });
    const fora = []; corpo.traverse((o) => { if (o.isMesh) fora.push(o); }); for (const o of fora) { while (o.children.length) o.parent.attach(o.children[0]); o.removeFromParent(); }
    this.rig = new Rig(corpo); this.ossos = new Map(this.rig.nos.map((o) => [o.name, o])); const alt = cx.max.y - cx.min.y, e = (ficha.altura || 1.8) / (alt || 1); this.escala = e; this.altura = ficha.altura || 1.8;
    this.dentro = new THREE.Group(); this.dentro.rotation.y = this.rig.giro; this.dentro.scale.setScalar(e); this.dentro.position.y = -cx.min.y * e; this.dentro.add(corpo); this.corpo = corpo; this.raiz.add(this.dentro); this.mx = new THREE.AnimationMixer(corpo);
    this.pecas.set('corpo', { modelo, nome: ficha.id }); modelo.entrar(this); modelo.g.forEach((g, n) => g && this.anexar(modelo, n)); this.lod(Math.max(n0, 0)); sis.vivos.add(this); for (const l of 'LR') fecharMao(this.rig, l, 0.34); // mão relaxada
  }
  esqueleto(src) { // mesmas matrizes de repouso do arquivo, ossos deste personagem
    let k = this.esqs.get(src); if (k) return k; const osso = (b) => { let o = this.ossos.get(b.name); if (!o) { const c = this.sis.nomeCanon(b.name); o = c && this.rig.mapa.get(c); } while (!o && b.parent) { b = b.parent; o = this.ossos.get(b.name); } return o || this.rig.mapa.get('hips'); };
    this.esqs.set(src, k = new THREE.Skeleton(src.bones.map(osso), src.boneInverses)); return k;
  }
  anexar(modelo, n) {
    for (const [slot, p] of this.pecas) {
      if (p.modelo !== modelo || this.malhas.some((m) => m.userData.slot === slot && m.userData.n === n)) continue; const g = modelo.g[n], cena = g.scene, cor = CORES_PECA[p.nome] ? { ...this.ficha.cores, ...CORES_PECA[p.nome] } : this.ficha.cores; cena.updateMatrixWorld(true);
      cena.traverse((o) => {
        if (!o.isMesh) return; const vc = !!o.geometry.attributes.color, mat = Array.isArray(o.material) ? o.material.map((m) => this.sis.mat.de(m, cor, vc)) : this.sis.mat.de(o.material, cor, vc); let m;
        if (o.isSkinnedMesh) { m = new THREE.SkinnedMesh(o.geometry, mat); m.bind(this.esqueleto(o.skeleton), o.bindMatrix); this.corpo.add(m); }
        else { m = new THREE.Mesh(o.geometry, mat); let pai = o.parent; if (slot === 'corpo') { while (pai && !this.ossos.has(pai.name)) pai = pai.parent; const alvo = (pai && this.ossos.get(pai.name)) || this.corpo; m.applyMatrix4((pai || cena).matrixWorld.clone().invert().multiply(o.matrixWorld)); alvo.add(m); } else { m.applyMatrix4(slot === 'mao_e' && p.nome.startsWith('escudo') ? MENOR.clone().multiply(o.matrixWorld) : o.matrixWorld); (slot.startsWith('mao') ? this.alca(slot) : this.encaixe(slot)).add(m); } }
        m.name = o.name; m.userData = { ...o.userData, n, slot }; m.frustumCulled = false; m.castShadow = n < 3 && !/cilios|olhos/.test(o.name); m.receiveShadow = true; m.visible = false; this.malhas.push(m);
      });
    }
    if (this.sup && this.supT >= 1) for (const x in this.sup) this.assentar(x); this.mostrar();
  }
  encaixe(slot) { // ponto de fixação alinhado em metros; as mãos seguem a empunhadura do acervo base
    const nome = 'encaixe_' + slot, c = SOCKET[slot] || 'chest', osso = this.rig.mapa.get(c) || this.rig.mapa.get('spine'); let s = osso.children.find((x) => x.name === nome); if (s) return s; s = new THREE.Group(); s.name = nome;
    const q = this.rig.mundo.get(osso).clone().invert(), base = this.sis.acervo.base?.rig, lado = slot === 'mao_d' ? 'r' : slot === 'mao_e' ? 'l' : ''; osso.updateWorldMatrix(true, false); const me = osso.matrixWorld.getMaxScaleOnAxis(), mr = this.raiz.getWorldScale(new THREE.Vector3()).x || 1;
    if (lado && base) {
      const h = base.nos.find((o) => o.name === 'handslot' + lado), L = lado.toUpperCase(), a = this.rig.pos, pm = this.rig.palma(L, base), d = a.get(osso).clone().sub(a.get(this.rig.mapa.get('lowerArm' + L))).normalize(), db = base.pos.get(base.mapa.get('hand' + L)).clone().sub(base.pos.get(base.mapa.get('lowerArm' + L))).normalize();
      const alinhado = this.rig.mundo.get(osso).clone().premultiply(pm ? pm.q : new THREE.Quaternion().setFromUnitVectors(d, db)); s.quaternion.copy(alinhado.invert()).multiply(base.mundo.get(h));
      s.position.copy(pm ? pm.centro : d.multiplyScalar(this.altura * 0.045 / this.escala)).applyQuaternion(q); const eb = this.corpo.getWorldScale(new THREE.Vector3()).x / mr, eo = me / mr; s.position.multiplyScalar(eb / eo);
    } else s.quaternion.copy(q);
    s.scale.setScalar(mr / me); osso.add(s); return s;
  }
  alca(slot) { // suporte que leva a peça entre a mão e o lugar de descanso
    const S = this.sup ||= {}; if (S[slot]) return S[slot].g; const g = new THREE.Group(); g.name = 'suporte_' + slot; S[slot] = { g, mao: this.encaixe(slot), costas: this.encaixe('costas_arma'), cinto: this.encaixe('cinto_arma') }; this.supT ??= 1; this.assentar(slot); return g;
  }
  solto(slot) { const n = this.pecas.get(slot)?.nome; return !!this.guardado && !(slot === 'mao_d' && (this.temArma || /^cajado/.test(n))); } // cajado serve de apoio e ferramenta de trabalho fica na mão
  alvoDe(slot) { // onde a peça deve estar agora, em metros
    const n = this.pecas.get(slot)?.nome || '', k = this.altura / 1.8, s = this.sup[slot]; if (!this.solto(slot)) return { pai: s.mao, ...NA_MAO }; const t = tipoDe(n), D = DESCANSO[t], p = new THREE.Vector3(D[0], D[1], D[2]).multiplyScalar(k), cinto = t === 'lamina' || t === 'cabo';
    if (cinto && /forte/.test(this.ficha.pecas?.corpo || '')) p.x += 0.025 * k; if (t === 'cabo') p.addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(D[3]), 0.06 - this.comprimento(slot)); if (!cinto && this.pecas.has('capa')) p.z -= 0.05 * k; if (t === 'escudo' && /^lanca/.test(this.pecas.get('mao_d')?.nome || '')) p.z -= 0.04 * k; return { pai: cinto ? s.cinto : s.costas, p, q: D[3] };
  }
  caixa(slot) { const b = new THREE.Box3(), c = new THREE.Box3(); for (const m of this.sup[slot].g.children) { m.geometry.boundingBox || m.geometry.computeBoundingBox(); m.updateMatrix(); b.union(c.copy(m.geometry.boundingBox).applyMatrix4(m.matrix)); } return b; } // tamanho real da peça
  comprimento(slot) { const y = this.caixa(slot).max.y; return y > 0 ? y : 0.6; }
  assentar(slot) { const s = this.sup?.[slot]; if (!s) return; const a = this.alvoDe(slot); a.pai.add(s.g); s.g.position.copy(a.p); s.g.quaternion.copy(a.q); s.g.scale.setScalar(1); s.de = null; }
  mover(k) { const e = k * k * (3 - 2 * k); for (const slot in this.sup) { const s = this.sup[slot]; if (!s.de) continue; if (k >= 1) { this.assentar(slot); continue; } s.g.position.lerpVectors(s.de.p, s.a.p, e); if (slot === 'mao_e' && this.guardado) s.g.position.x += Math.sin(k * Math.PI) * 0.16; s.g.quaternion.slerpQuaternions(s.de.q, s.a.q, e); s.g.scale.setScalar(1); } }
  punho(arco) { for (const [l, s] of [['L', 'mao_e'], ['R', 'mao_d']]) fecharMao(this.rig, l, arco || (this.pecas.has(s) && !this.solto(s)) ? 1 : 0.34); } // mãos fechadas só em volta do que seguram
  recolher(sim, ja) { // armas e escudo guardados no corpo (sim) ou em punho; ja: sem o movimento
    if (!!this.guardado === !!sim) return false; this.guardado = !!sim; const e = this.estilo.replace(/_l$/, ''); this.estilo = sim && ESTILOS[e + '_l'] ? e + '_l' : e; this.punho();
    for (const slot in this.sup) { const s = this.sup[slot], a = this.alvoDe(slot); if (ja || !this.visivel) { this.assentar(slot); continue; } if (a.pai === s.g.parent) continue; a.pai.attach(s.g); s.a = a; s.de = { p: s.g.position.clone(), q: s.g.quaternion.clone() }; this.supT = 0; } return true;
  }
  bainha() { // bainha de couro da espada ou da faca, sempre no cinto
    const n = this.pecas.get('mao_d')?.nome || '', quer = /^(espada|faca)/.test(n) && this.sup?.mao_d ? n : ''; if ((this.bainhaDe || '') === quer) return; this.bainhaDe = quer; this.malhas = this.malhas.filter((m) => m.userData.slot !== 'bainha' || (m.removeFromParent(), m.geometry.dispose(), false)); if (!quer) return;
    const s = this.sup.mao_d, b = this.caixa('mao_d'); if (b.isEmpty()) { this.bainhaDe = ''; return; } const y0 = /^faca/.test(n) ? 0.055 : 0.075, y1 = b.max.y + 0.015, l = /^faca/.test(n) ? 0.022 : 0.034, g = new THREE.CylinderGeometry(0.55, 1, y1 - y0, 10, 4); g.translate(0, (y0 + y1) / 2, 0); g.scale(l, 1, 0.014);
    const m = new THREE.Mesh(g, couro), D = DESCANSO.lamina, k = this.altura / 1.8; m.position.set(D[0] + (/forte/.test(this.ficha.pecas?.corpo || '') ? 0.025 : 0), D[1], D[2]).multiplyScalar(k); m.quaternion.copy(D[3]); m.name = 'bainha'; m.userData = { n: 0, slot: 'bainha' }; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; s.cinto.add(m); this.malhas.push(m);
  }
  async equipar(slot, nome) { // nome null desequipa. O nível atual entra primeiro, os outros vêm sob demanda
    const v = (this.versao ||= {}); const t = v[slot] = (v[slot] || 0) + 1; const mod = nome ? this.sis.modelo('peca', slot, nome, this.ficha.pecas?.corpo) : null; if (nome && !mod) return false;
    if (mod) { try { await mod.pedir(Math.max(0, this.nivel), 4); } catch { return false; } } if (v[slot] !== t || this.morto) return false;
    this.tirar(slot); if (mod) { this.pecas.set(slot, { modelo: mod, nome }); mod.entrar(this); mod.g.forEach((g, n) => g && this.anexar(mod, n)); } if (this.sup) for (const x in this.sup) this.assentar(x); if (slot.startsWith('mao')) this.punho();
    this.mostrar(); return true;
  }
  tirar(slot) { const p = this.pecas.get(slot); if (!p || slot === 'corpo') return; this.pecas.delete(slot); this.malhas = this.malhas.filter((m) => m.userData.slot !== slot || (m.removeFromParent(), false)); if (![...this.pecas.values()].some((x) => x.modelo === p.modelo)) p.modelo.sair(this); }
  lod(n) { if (n === this.nivel) return; this.nivel = n; for (const p of this.pecas.values()) p.modelo.pedir(n, 3 - n).catch(() => {}); this.mostrar(); }
  mostrar() { this.bainha(); // cada peça usa o nível pedido ou, enquanto carrega, o mais próximo disponível
    const tem = new Map(); for (const m of this.malhas) { const u = m.userData; (tem.get(u.slot) || tem.set(u.slot, new Set()).get(u.slot)).add(u.n); }
    const usa = new Map([...tem].map(([s, c]) => [s, [...c].sort((a, b) => Math.abs(a - this.nivel) - Math.abs(b - this.nivel) || b - a)[0]])); const tapa = [...this.pecas].filter(([, p]) => !/^trapos/.test(p.nome)).map(([s]) => ESCONDE[s]).filter(Boolean), ne = this.pecas.get('elmo')?.nome || '', elmo = /fechado/i.test(ne), topo = !!ne && !/^coroa/.test(ne);
    for (const m of this.malhas) { const u = m.userData; m.visible = usa.get(u.slot) === u.n && !(u.slot === 'corpo' && tapa.some((r) => r.test(m.name))) && !(u.slot === 'cabelo' && (elmo || (topo && /topo/.test(m.name)))) && !this.oculta?.has(u.slot === 'bainha' ? 'mao_d' : u.slot); }
  }
  get chao() { return this._chao ||= new Chao(this); }
  viver() { return this.vida ||= new Vida(this); } // liga olhar, piscadas e fala
  async preparar(...acoes) { await Promise.all(acoes.map(async (a) => { const k = this.estilo + '/' + a; if (this.acoes.has(k)) return; const c = await this.sis.acervo.clipe(this.rig, this.estilo, a, this.pecas.get('corpo').modelo.clipes); if (c) this.acoes.set(k, this.mx.clipAction(c)); })); }
  async tocar(acao, { vel = 1, fade = 0.2, repetir = !UMA_VEZ.has(acao) } = {}) {
    this.querer = acao; const k = this.estilo + '/' + acao; if (!this.acoes.has(k)) await this.preparar(acao); if (this.querer !== acao || this.morto) return null; const a = this.acoes.get(k); if (!a) return null;
    if (this.atual === a && repetir) { a.timeScale = vel; return a; } const p = this.atual; a.reset().setLoop(repetir ? THREE.LoopRepeat : THREE.LoopOnce); a.clampWhenFinished = !repetir; a.timeScale = vel; a.setEffectiveWeight(1).play(); if (p && p !== a) p.crossFadeTo(a, fade, false); this.atual = a; return a;
  }
  atualizar(dt, dist, vies = 1) { // troca de LOD com folga de 12% (evita piscar) e animação menos frequente ao longe
    const d = dist / vies / Math.max(1, this.altura / 1.8); let n = 0; while (n < 3 && d > DIST[n] * (this.nivel > n ? 0.88 : 1)) n++; this.lod(n); if (this.supT < 1) { this.supT = Math.min(1, this.supT + dt / 0.28); this.mover(this.supT); } if (this.externo) return;
    this.resto += dt; if (!this.visivel) return; const cada = [1, 1, 2, 4][n]; if (++this.salto % cada) return; this.vida?.antes(); this.mx.update(this.resto); if (this.vida && n < 3) { this.vida.modo = n < 2 && !SENTA.test(this.querer) ? 'pe' : null; this.vida.depois(this.resto, this.raiz.rotation.y, this.raiz.position, dist < 9); } this.resto = 0;
  }
  descartar() { this.morto = true; this.mx.stopAllAction(); for (const p of new Set([...this.pecas.values()].map((x) => x.modelo))) p.sair(this); for (const s of this.esqs.values()) s.dispose(); this.raiz.removeFromParent(); this.sis.vivos.delete(this); }
}

export class Sistema {
  constructor(ativos, acervo, mat, nomeCanon) { Object.assign(this, { at: ativos, acervo, mat, nomeCanon, vivos: new Set(), modelos: new Map(), vies: 1 }); this.f = new THREE.Frustum(); this.m = new THREE.Matrix4(); this.s = new THREE.Sphere(); this.v = new THREE.Vector3(); }
  registro(tipo, a, b, c) { const m = this.at.man, p = m.pecas?.[a]; return tipo === 'peca' ? p?.[b] || p?.[`${b}@${c}`] || (c ? null : p?.[b + '@homem'] || p?.[b + '@mulher']) : m.personagens?.[a] || m.teste?.[a]; }
  modelo(tipo, a, b, c) { const k = [tipo, a, b, c].join('/'); let x = this.modelos.get(k); if (!x) { const r = this.registro(tipo, a, b, c); if (!r) return null; this.modelos.set(k, x = new Modelo(this.at, r)); } return x; }
  situacao(id) { const f = POR_ID.get(id); if (this.registro('', id)) return 'completo'; return f && Object.entries(f.pecas).every(([s, n]) => this.registro('peca', s, n, f.pecas.corpo)) ? 'modular' : 'aguardando'; }
  fichaDe(id) { return POR_ID.get(id) || { id, nome: id, estilo: 'espada', altura: 1.8, pecas: {}, cores: {}, teste: true }; }
  corpoDe(id) { return this.registro('', id) ? this.modelo('', id) : this.situacao(id) === 'modular' ? this.modelo('peca', 'corpo', POR_ID.get(id).pecas.corpo) : null; }
  async criar(id, { nivel = 3 } = {}) { // mostra primeiro o nível leve e melhora sozinho quando chega perto
    const mod = this.corpoDe(id); if (!mod) return null; await mod.pedir(nivel, 5); const p = new Personagem(this, this.fichaDe(id), mod); if (this.situacao(id) === 'modular') await Promise.all(Object.entries(p.ficha.pecas).filter(([s]) => s !== 'corpo').map(([s, n]) => p.equipar(s, n))); return p;
  }
  async precarregar(id) { const mod = this.corpoDe(id); if (!mod) return false; const l = [mod]; if (this.situacao(id) === 'modular') for (const [s, n] of Object.entries(POR_ID.get(id).pecas)) if (s !== 'corpo') l.push(this.modelo('peca', s, n, POR_ID.get(id).pecas.corpo)); await Promise.all(l.flatMap((m) => m.urls.map((_, n) => m.pedir(n, 5)))); return true; }
  criarSync(id) { const mod = this.corpoDe(id); if (!mod?.g.some(Boolean)) return null; const p = new Personagem(this, this.fichaDe(id), mod); if (this.situacao(id) === 'modular') for (const [s, n] of Object.entries(p.ficha.pecas)) if (s !== 'corpo') { const m = this.modelo('peca', s, n, p.ficha.pecas.corpo); p.pecas.set(s, { modelo: m, nome: n }); m.entrar(p); m.g.forEach((g, k) => g && p.anexar(m, k)); } p.punho(); return p; }
  avulso(gltf, nome) { const m = new Modelo(this.at, { lods: [{ url: '' }] }); m.g[0] = gltf; const id = nome.replace(/\.gl(b|tf)$/i, ''), p = new Personagem(this, { ...this.fichaDe(id), nome: id }, m); return p; } // arquivo solto pelo usuário
  atualizar(dt, camera) {
    camera.updateMatrixWorld(); this.f.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const cont = [0, 0, 0, 0];
    for (const p of this.vivos) { if (!p.raiz.parent) continue; /* guardado para reuso */ p.raiz.updateWorldMatrix(true, false); this.v.setFromMatrixPosition(p.raiz.matrixWorld); this.s.center.copy(this.v).y += p.altura / 2; this.s.radius = p.altura * 1.3; const dist = this.v.distanceTo(camera.position); if (!p.externo) { p.visivel = dist < 14 || this.f.intersectsSphere(this.s); p.dentro.visible = p.visivel; } p.atualizar(dt, dist, this.vies); if (p.visivel && p.raiz.visible) cont[p.nivel]++; }
    this.porNivel = cont;
  }
}
