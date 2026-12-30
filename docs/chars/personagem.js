// Personagem modular: corpo + peças equipáveis no mesmo esqueleto, com 4 níveis de detalhe trocados pela distância.
import { CORES_PECA } from './catalogo.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone as clonar } from 'three/addons/utils/SkeletonUtils.js';
import { Rig, fecharMao, UMA_VEZ, ESTILOS } from './animacao.js';
import { POR_ID } from './catalogo.js';
import { VOLUME, folga } from './fusao.js'; import { Vida, esculpir } from './vida.js'; import { Chao } from './chao.js';
export const ESCUDO = 0.72; // tamanho dos escudos em relação ao modelo original (92 cm): 66 cm de lado a lado
const MENOR = new THREE.Matrix4().makeScale(ESCUDO, ESCUDO, 0.95);

// onde cada coisa repousa quando está tudo calmo, em metros a partir do osso: escudo, arco e lança nas costas; espada, machado e faca no cinto, do lado esquerdo
const base3 = (y, z) => { const Y = new THREE.Vector3(...y).normalize(), Z = new THREE.Vector3(...z), X = new THREE.Vector3().crossVectors(Y, Z).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z.crossVectors(X, Y))); };
const giro = (...e) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...e, 'YXZ')), NA_MAO = { p: new THREE.Vector3(), q: new THREE.Quaternion() }, NO_BRACO = { p: [0.05, 0, 0.082], q: giro(0, -0.25, 0) }; // o escudo fica por fora do antebraço, preso por alça e correia
const DESCANSO = { escudo: [0.02, 0.02, -0.145, giro(0.08, Math.PI, 0.35)], arco: [0, 0, -0.16, giro(0.06, 0, 0.55)], lanca: [-0.05, -0.12, -0.15, giro(0.05, 0, 0.3)], lamina: [0.185, 0.17, 0.08, base3([0.1, -0.78, -0.6], [1, 0, 0])], cabo: [0.19, 0.19, 0.02, base3([-0.06, 0.94, 0.3], [-1, 0, 0])] };
const couro = new THREE.MeshStandardMaterial({ color: '#3a2415', roughness: 0.78 }), GA = {}, geoAlca = () => GA.g ||= (() => { const cabo = new THREE.CylinderGeometry(0.014, 0.014, 0.15, 8), l = [cabo]; for (const y of [-0.075, 0.075]) { const b = new THREE.BoxGeometry(0.022, 0.018, 0.08); b.translate(0, y, 0.036); l.push(b); } const c = new THREE.CylinderGeometry(0.098, 0.092, 0.036, 20, 1, true); c.rotateZ(Math.PI / 2); c.translate(0.235, -0.01, 0.036); const d = new THREE.CylinderGeometry(0.093, 0.087, 0.036, 20, 1, true); d.rotateZ(Math.PI / 2); d.translate(0.235, -0.01, 0.036); l.push(c, d); return mergeGeometries(l); })(), tipoDe = (n) => /^(escudo|arco|lanca)/.exec(n)?.[1] || (/^(espada|faca)/.test(n) ? 'lamina' : 'cabo');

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
    const cx = modelo.caixa?.[n0]?.clone() || new THREE.Box3(), b = new THREE.Box3(); if (cx.isEmpty()) corpo.traverse((o) => { if (o.isMesh) { if (o.isSkinnedMesh) { o.skeleton.update(); o.computeBoundingBox(); b.copy(o.boundingBox); } else { o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox); } cx.union(b.applyMatrix4(o.matrixWorld)); } }); (modelo.caixa ||= [])[n0] ||= cx.clone(); // a medida é do arquivo: uma vez só, e não a cada pessoa
    const fora = []; corpo.traverse((o) => { if (o.isMesh) fora.push(o); }); for (const o of fora) { while (o.children.length) o.parent.attach(o.children[0]); o.removeFromParent(); }
    this.rig = new Rig(corpo); this.ossos = new Map(this.rig.nos.map((o) => [o.name, o])); const alt = cx.max.y - cx.min.y, e = (ficha.altura || 1.8) / (alt || 1); this.escala = e; this.altura = ficha.altura || 1.8;
    this.dentro = new THREE.Group(); this.dentro.rotation.y = this.rig.giro; this.dentro.scale.setScalar(e); this.dentro.position.y = -cx.min.y * e; this.dentro.add(corpo); this.corpo = corpo; this.raiz.add(this.dentro); this.mx = new THREE.AnimationMixer(corpo);
    this.pecas.set('corpo', { modelo, nome: ficha.id }); modelo.entrar(this); modelo.g.forEach((g, n) => g && this.anexar(modelo, n)); this.lod(Math.max(n0, 0)); sis.vivos.add(this); for (const l of 'LR') fecharMao(this.rig, l, 0.34); // mão relaxada
  }
  esqueleto(src) { // mesmas matrizes de repouso do arquivo, ossos deste personagem
    const ch = src.boneInverses; let k = this.esqs.get(ch); if (k) return k; const osso = (b) => { let o = this.ossos.get(b.name); if (!o) { const c = this.sis.nomeCanon(b.name); o = c && this.rig.mapa.get(c); } while (!o && b.parent) { b = b.parent; o = this.ossos.get(b.name); } return o || this.rig.mapa.get('hips'); };
    this.esqs.set(ch, k = new THREE.Skeleton(src.bones.map(osso), src.boneInverses)); return k;
  }
  anexar(modelo, n) {
    for (const [slot, p] of this.pecas) {
      if (p.modelo !== modelo || this.malhas.some((m) => m.userData.slot === slot && m.userData.n === n)) continue; const g = modelo.g[n], cena = g.scene, cor = CORES_PECA[p.nome] ? { ...this.ficha.cores, ...CORES_PECA[p.nome] } : this.ficha.cores; cena.updateMatrixWorld(true);
      cena.traverse((o) => {
        if (!o.isMesh) return; const vc = !!o.geometry.attributes.color, mat = Array.isArray(o.material) ? o.material.map((m) => this.sis.mat.de(m, cor, vc)) : this.sis.mat.de(o.material, cor, vc); const rig = (x) => this.sis.mat.variante(x, 'r'); let m;
        if (o.isSkinnedMesh) { m = new THREE.SkinnedMesh(o.geometry, mat); m.bind(this.esqueleto(o.skeleton), o.bindMatrix); m.boundingSphere = VOLUME; this.corpo.add(m); }
        else { m = new THREE.Mesh(o.geometry, Array.isArray(mat) ? mat.map(rig) : rig(mat)); let pai = o.parent; if (slot === 'corpo') { while (pai && !this.ossos.has(pai.name)) pai = pai.parent; const alvo = (pai && this.ossos.get(pai.name)) || this.corpo; m.applyMatrix4((pai || cena).matrixWorld.clone().invert().multiply(o.matrixWorld)); alvo.add(m); } else { m.applyMatrix4(slot === 'mao_e' && p.nome.startsWith('escudo') ? MENOR.clone().multiply(o.matrixWorld) : o.matrixWorld); (slot.startsWith('mao') ? this.alca(slot) : this.encaixe(slot)).add(m); } }
        m.name = o.name; m.userData = { ...o.userData, n, slot, mat0: m.material }; m.frustumCulled = false; m.castShadow = m.userData.sombra = n < 3 && !/cilios|olhos/.test(o.name); m.receiveShadow = true; m.visible = false; this.malhas.push(m);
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
    const n = this.pecas.get(slot)?.nome || '', k = this.altura / 1.8, s = this.sup[slot]; if (!this.solto(slot)) return n.startsWith('escudo') ? { pai: s.mao, p: new THREE.Vector3(...NO_BRACO.p).multiplyScalar(k), q: NO_BRACO.q } : { pai: s.mao, ...NA_MAO }; const t = tipoDe(n), D = DESCANSO[t], p = new THREE.Vector3(D[0], D[1], D[2]).multiplyScalar(k), cinto = t === 'lamina' || t === 'cabo';
    if (cinto && /forte/.test(this.ficha.pecas?.corpo || '')) p.x += 0.025 * k; if (t === 'cabo') p.addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(D[3]), 0.06 - this.comprimento(slot)); if (!cinto && this.pecas.has('capa')) p.z -= 0.05 * k; if (t === 'escudo' && /^lanca/.test(this.pecas.get('mao_d')?.nome || '')) p.z -= 0.04 * k; return { pai: cinto ? s.cinto : s.costas, p, q: D[3] };
  }
  caixa(slot) { const b = new THREE.Box3(), c = new THREE.Box3(); for (const m of this.sup[slot].g.children) { m.geometry.boundingBox || m.geometry.computeBoundingBox(); m.updateMatrix(); b.union(c.copy(m.geometry.boundingBox).applyMatrix4(m.matrix)); } return b; } // tamanho real da peça
  comprimento(slot) { const y = this.caixa(slot).max.y; return y > 0 ? y : 0.6; }
  assentar(slot) { const s = this.sup?.[slot]; if (!s || this.caido) return; const a = this.alvoDe(slot); a.pai.add(s.g); s.g.position.copy(a.p); s.g.quaternion.copy(a.q); s.g.scale.setScalar(1); s.de = null; }
  mover(k) { const e = k * k * (3 - 2 * k); for (const slot in this.sup) { const s = this.sup[slot]; if (!s.de) continue; if (k >= 1) { this.assentar(slot); continue; } s.g.position.lerpVectors(s.de.p, s.a.p, e); if (slot === 'mao_e' && this.guardado) s.g.position.x += Math.sin(k * Math.PI) * 0.16; s.g.quaternion.slerpQuaternions(s.de.q, s.a.q, e); s.g.scale.setScalar(1); } }
  punho(arco, alvo) { for (const [l, s] of [['L', 'mao_e'], ['R', 'mao_d']]) { const pega = arco || (this.pecas.has(s) && !this.solto(s)); fecharMao(this.rig, l, 1, pega ? null : this.maoModo || 'solta', alvo); } if (!alvo) this.dedosT = 0; }
  gestoDaMao(nome) { // andando, dedos relaxados; correndo, punho frouxo; mão aberta só nos gestos. Os dedos passam de uma pose à outra sem salto
    const m = /acena|calma|fora|aponta|palma|aquece|conversa|conta|nada|boia|reveren|olhalonge|espreg/i.test(nome || '') ? 'aberta' : /corr|dispara|running/i.test(nome || '') ? 'corre' : 'solta'; if (m === (this.maoModo || 'solta')) return; this.maoModo = m; this.punho(false, this.dedos = []); this.dedosT = 0.25;
  }
  recolher(sim, ja) { // armas e escudo guardados no corpo (sim) ou em punho; ja: sem o movimento
    if (this.caido || !!this.guardado === !!sim) return false; this.guardado = !!sim; const e = this.estilo.replace(/_l$/, ''); this.estilo = sim && ESTILOS[e + '_l'] ? e + '_l' : e; this.punho();
    for (const slot in this.sup) { const s = this.sup[slot], a = this.alvoDe(slot); if (ja || !this.visivel) { this.assentar(slot); continue; } if (a.pai === s.g.parent) continue; a.pai.attach(s.g); s.a = a; s.de = { p: s.g.position.clone(), q: s.g.quaternion.clone() }; this.supT = 0; } return true;
  }
  correia() { // alça na mão e correia no antebraço, atrás do escudo
    const tem = !!this.sup?.mao_e && !!this.pecas.get('mao_e')?.nome.startsWith('escudo'); if (tem === !!this.temAlca) return; this.temAlca = tem; if (!tem) { this.malhas = this.malhas.filter((m) => m.userData.slot !== 'alca' || (m.removeFromParent(), false)); return; }
    const k = this.altura / 1.8, m = new THREE.Mesh(geoAlca(), couro); m.scale.setScalar(k); m.quaternion.copy(NO_BRACO.q).invert(); m.position.set(...NO_BRACO.p).multiplyScalar(-k).applyQuaternion(m.quaternion); m.name = 'alca'; m.userData = { n: 0, slot: 'alca' }; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; this.sup.mao_e.g.add(m); this.malhas.push(m);
  }
  cair(sim) { // ao morrer, arma e escudo soltam-se das mãos e ficam no chão ao lado do corpo
    if (!!this.caido === !!sim) return; this.caido = !!sim; const S = this.sup || {}; if (!sim) { for (const x in S) this.assentar(x); this.largando = null; this.punho(); this.bainhaDe = null; this.mostrar(); return; }
    this.largando = []; this.quedaT = 0; for (const slot in S) { if (!this.pecas.has(slot) || this.oculta?.has(slot)) continue; const s = S[slot], t = tipoDe(this.pecas.get(slot).nome); if (this.solto(slot) && (t === 'lamina' || t === 'cabo')) continue; this.largando.push({ slot, s, t }); }
    const b = this.malhas.find((m) => m.userData.slot === 'bainha'), L = base3([0.12, -0.99, 0.05], [1, 0, 0]); if (b) b.quaternion.copy(L); const d = S.mao_d; if (d && d.g.parent === d.cinto) d.g.quaternion.copy(/^(espada|faca)/.test(this.pecas.get('mao_d')?.nome) ? L : base3([-0.1, 0.99, 0.05], [-1, 0, 0]));
  }
  soltando(dt) { // cada peça sai da mão no meio da queda, cai e deita no chão
    this.quedaT += dt; for (const x of this.largando) { const g = x.s.g, k = this.altura / 1.8; if (!x.de) { if (this.quedaT < (x.slot === 'mao_e' ? 0.42 : 0.55)) continue; this.dentro.attach(g); g.updateMatrix(); const lado = x.slot === 'mao_e' ? 1 : -1, esc = g.scale.x; x.esc = esc; x.de = { p: g.position.clone(), q: g.quaternion.clone() }; x.t0 = this.quedaT; if (x.slot === 'mao_d') fecharMao(this.rig, 'R', 0.3); else fecharMao(this.rig, 'L', 0.3);
        const D = x.t === 'escudo' ? [0.84, 0.03, -0.45] : x.t === 'lanca' ? [0.66, 0.03, 0] : [0.72, 0.03, -0.35], d = this.dentro, f = k * d.scale.x / this.escala, h = this.rig.mapa.get('hips').getWorldPosition(new THREE.Vector3()); this.raiz.updateWorldMatrix(true, true); this.raiz.worldToLocal(h); // onde o quadril está caindo
        x.no = { p: new THREE.Vector3(h.x + D[0] * lado * f, D[1] * f, h.z + D[2] * f), q: x.t === 'escudo' ? giro(-Math.PI / 2, 0.7, 0) : base3(x.t === 'lanca' ? [-0.12, 0, -1] : [-0.4, 0, -0.9], [0, 1, 0]) }; x.ate = { p: new THREE.Vector3(), q: new THREE.Quaternion() }; }
      { const r = this.raiz, w = r.localToWorld(x.ate.p.copy(x.no.p)), Q = r.getWorldQuaternion(new THREE.Quaternion()).multiply(x.no.q), solo = this.sis.solo, base = r.getWorldPosition(new THREE.Vector3()).y; if (solo) { const y = solo(w.x, w.z); if (Math.abs(y - base) < 0.9) { w.y = y + 0.03; Q.premultiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.chao.normal(w.x, w.z))); } } this.dentro.updateWorldMatrix(true, false); this.dentro.worldToLocal(w); x.ate.q.copy(this.dentro.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(Q)); } // cada peça deita no terreno que tem embaixo
      const u = Math.min(1, (this.quedaT - x.t0) / 0.42), v = u * u, bate = u < 1 ? 0 : Math.max(0, 1 - (this.quedaT - x.t0 - 0.42) / 0.16); g.position.lerpVectors(x.de.p, x.ate.p, u); g.position.y = x.de.p.y + (x.ate.p.y - x.de.p.y) * v + Math.sin(bate * Math.PI) * 0.035 * x.esc; g.quaternion.slerpQuaternions(x.de.q, x.ate.q, u); g.scale.setScalar(x.esc); }
    if (this.largando.every((x) => x.de && this.quedaT > Math.max(1.6, x.t0 + 0.6)) || this.quedaT > 3) this.largando = null;
  }
  bainha() { // bainha de couro da espada ou da faca, sempre no cinto
    const n = this.pecas.get('mao_d')?.nome || '', quer = /^(espada|faca)/.test(n) && this.sup?.mao_d ? n : ''; if ((this.bainhaDe || '') === quer) return; this.bainhaDe = quer; this.malhas = this.malhas.filter((m) => m.userData.slot !== 'bainha' || (m.removeFromParent(), m.geometry.dispose(), false)); if (!quer) return;
    const s = this.sup.mao_d, b = this.caixa('mao_d'); if (b.isEmpty()) { this.bainhaDe = ''; return; } const y0 = /^faca/.test(n) ? 0.055 : 0.075, y1 = b.max.y + 0.015, l = /^faca/.test(n) ? 0.022 : 0.034, g = new THREE.CylinderGeometry(0.55, 1, y1 - y0, 10, 4); g.translate(0, (y0 + y1) / 2, 0); g.scale(l, 1, 0.014);
    const m = new THREE.Mesh(g, couro), D = DESCANSO.lamina, k = this.altura / 1.8; m.position.set(D[0] + (/forte/.test(this.ficha.pecas?.corpo || '') ? 0.025 : 0), D[1], D[2]).multiplyScalar(k); m.quaternion.copy(D[3]); m.name = 'bainha'; m.userData = { n: 0, slot: 'bainha' }; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; s.cinto.add(m); this.malhas.push(m);
  }
  async equipar(slot, nome) { // nome null desequipa. O nível atual entra primeiro, os outros vêm sob demanda
    const v = (this.versao ||= {}); const t = v[slot] = (v[slot] || 0) + 1; const mod = nome ? this.sis.modelo('peca', slot, nome, this.ficha.pecas?.corpo) : null; if (nome && !mod) return false;
    if (mod) { try { await mod.pedir(Math.max(0, this.nivel), 4); await folga(); } catch { return false; } } if (v[slot] !== t || this.morto) return false;
    this.tirar(slot); if (mod) { this.pecas.set(slot, { modelo: mod, nome }); mod.entrar(this); mod.g.forEach((g, n) => g && this.anexar(mod, n)); } if (this.sup) for (const x in this.sup) this.assentar(x); if (slot.startsWith('mao')) this.punho();
    this.mostrar(); return true;
  }
  tirar(slot) { const p = this.pecas.get(slot); if (!p || slot === 'corpo') return; this.pecas.delete(slot); this.malhas = this.malhas.filter((m) => m.userData.slot !== slot || (m.removeFromParent(), false)); if (![...this.pecas.values()].some((x) => x.modelo === p.modelo)) p.modelo.sair(this); }
  lod(n) { if (n === this.nivel) return; this.nivel = n; for (const p of this.pecas.values()) p.modelo.pedir(n, 3 - n).catch(() => {}); this.mostrar(); }
  mostrar() { this.bainha(); this.correia(); // cada peça usa o nível pedido ou, enquanto carrega, o mais próximo disponível
    const tem = new Map(); for (const m of this.malhas) { const u = m.userData; (tem.get(u.slot) || tem.set(u.slot, new Set()).get(u.slot)).add(u.n); }
    const usa = new Map([...tem].map(([s, c]) => [s, [...c].sort((a, b) => Math.abs(a - this.nivel) - Math.abs(b - this.nivel) || b - a)[0]])); const tapa = [...this.pecas].filter(([, p]) => !/^trapos/.test(p.nome)).map(([s]) => ESCONDE[s]).filter(Boolean), ne = this.pecas.get('elmo')?.nome || '', elmo = /fechado/i.test(ne), topo = !!ne && !/^coroa/.test(ne);
    for (const m of this.malhas) { const u = m.userData; m.visible = usa.get(u.slot) === u.n && !(u.slot === 'corpo' && tapa.some((r) => r.test(m.name))) && !(u.slot === 'cabelo' && (elmo || (topo && /topo/.test(m.name)))) && !this.oculta?.has(u.slot === 'bainha' ? 'mao_d' : u.slot === 'alca' ? 'mao_e' : u.slot) && !(this.nivel > 0 && (u.slot === 'alca' || /cilios/.test(m.name))); /* de longe, cílio e alça não chegam a um ponto na tela */ u.quer = m.visible; } this.sis.fusao?.vestir(this);
  }
  get chao() { return this._chao ||= new Chao(this); }
  viver() { return this.vida ||= new Vida(this); } // liga olhar, piscadas e fala
  async preparar(...acoes) { await Promise.all(acoes.map(async (a) => { const k = this.estilo + '/' + a; if (this.acoes.has(k)) return; const c = await this.sis.acervo.clipe(this.rig, this.estilo, a, this.pecas.get('corpo').modelo.clipes); if (c) this.acoes.set(k, this.mx.clipAction(c)); })); }
  async tocar(acao, { vel = 1, fade = 0.2, repetir = !UMA_VEZ.has(acao) } = {}) { this.gestoDaMao(acao);
    this.querer = acao; this.cair(acao === 'morte'); const k = this.estilo + '/' + acao; if (!this.acoes.has(k)) await this.preparar(acao); if (this.querer !== acao || this.morto) return null; const a = this.acoes.get(k); if (!a) return null;
    if (this.atual === a && repetir) { a.timeScale = vel; return a; } const p = this.atual; a.reset().setLoop(repetir ? THREE.LoopRepeat : THREE.LoopOnce); a.clampWhenFinished = !repetir; a.timeScale = vel; a.setEffectiveWeight(1).play(); if (p && p !== a) p.crossFadeTo(a, fade, false); this.atual = a; return a;
  }
  atualizar(dt, dist, vies = 1) { // troca de LOD com folga de 12% (evita piscar) e animação menos frequente ao longe
    const d = dist / vies / Math.max(1, this.altura / 1.8); let n = 0; while (n < 3 && d > DIST[n] * (this.nivel > n ? 0.88 : 1)) n++; this.lod(n); if (this.supT < 1) { this.supT = Math.min(1, this.supT + dt / 0.28); this.mover(this.supT); } if (this.largando) this.soltando(dt); if (this.dedosT > 0) { const k = Math.min(1, dt / this.dedosT); for (const [o, q] of this.dedos) o.quaternion.slerp(q, k); this.dedosT -= dt; } if (this.externo) return;
    this.resto += dt; if (!this.visivel) return; const cada = [1, 1, 2, 4][n]; if (++this.salto % cada) return; this.vida?.antes(); this.mx.update(this.resto); if (this.vida && n < 3) { this.vida.modo = this.querer === 'morte' ? 'chao' : n < 2 && !SENTA.test(this.querer) ? 'pe' : null; this.vida.depois(this.resto, this.raiz.rotation.y, this.raiz.position, dist < 9); } this.resto = 0;
  }
  descartar() { this.morto = true; this.sis.fusao?.despir(this); this.mx.stopAllAction(); for (const p of new Set([...this.pecas.values()].map((x) => x.modelo))) p.sair(this); for (const s of this.esqs.values()) s.dispose(); this.raiz.removeFromParent(); this.sis.vivos.delete(this); }
}

export class Sistema {
  constructor(ativos, acervo, mat, nomeCanon) { Object.assign(this, { at: ativos, acervo, mat, nomeCanon, vivos: new Set(), modelos: new Map(), vies: 1 }); this.f = new THREE.Frustum(); this.m = new THREE.Matrix4(); this.s = new THREE.Sphere(); this.v = new THREE.Vector3(); }
  registro(tipo, a, b, c) { const m = this.at.man, p = m.pecas?.[a]; return tipo === 'peca' ? p?.[b] || p?.[`${b}@${c}`] || (c ? null : p?.[b + '@homem'] || p?.[b + '@mulher']) : m.personagens?.[a] || m.teste?.[a]; }
  modelo(tipo, a, b, c) { const k = [tipo, a, b, c].join('/'); let x = this.modelos.get(k); if (!x) { const r = this.registro(tipo, a, b, c); if (!r) return null; this.modelos.set(k, x = new Modelo(this.at, r)); } return x; }
  situacao(id) { const f = POR_ID.get(id); if (this.registro('', id)) return 'completo'; return f && Object.entries(f.pecas).every(([s, n]) => this.registro('peca', s, n, f.pecas.corpo)) ? 'modular' : 'aguardando'; }
  fichaDe(id) { return POR_ID.get(id) || { id, nome: id, estilo: 'espada', altura: 1.8, pecas: {}, cores: {}, teste: true }; }
  corpoDe(id) { return this.registro('', id) ? this.modelo('', id) : this.situacao(id) === 'modular' ? this.modelo('peca', 'corpo', POR_ID.get(id).pecas.corpo) : null; }
  async criar(id, { nivel = 3 } = {}) { // mostra primeiro o nível leve e melhora sozinho quando chega perto
    const mod = this.corpoDe(id); if (!mod) return null; await mod.pedir(nivel, 5); await folga(); const p = new Personagem(this, this.fichaDe(id), mod); if (this.situacao(id) === 'modular') await Promise.all(Object.entries(p.ficha.pecas).filter(([s]) => s !== 'corpo').map(([s, n]) => p.equipar(s, n))); return p;
  }
  antecipar(ids, nivel = 2) { // baixa tudo em paralelo enquanto as pessoas são montadas uma a uma
    for (const id of ids) { const mod = this.corpoDe(id); if (!mod) continue; const l = [mod], f = POR_ID.get(id); if (this.situacao(id) === 'modular') for (const [s, n] of Object.entries(f.pecas)) if (s !== 'corpo') l.push(this.modelo('peca', s, n, f.pecas.corpo)); for (const m of l) m?.pedir(nivel, 1).catch(() => 0); }
  }
  async precarregar(id, de = 0) { /* de: primeiro nível a baixar; o detalhe máximo de quem está longe vem só quando a pessoa chega perto */ const mod = this.corpoDe(id); if (!mod) return false; const l = [mod]; if (this.situacao(id) === 'modular') for (const [s, n] of Object.entries(POR_ID.get(id).pecas)) if (s !== 'corpo') l.push(this.modelo('peca', s, n, POR_ID.get(id).pecas.corpo)); await Promise.all(l.flatMap((m) => m.urls.map((_, n) => n >= Math.min(de, m.urls.length - 1) ? m.pedir(n, 5) : 0))); return true; }
  criarSync(id) { const mod = this.corpoDe(id); if (!mod?.g.some(Boolean)) return null; const p = new Personagem(this, this.fichaDe(id), mod); if (this.situacao(id) === 'modular') for (const [s, n] of Object.entries(p.ficha.pecas)) if (s !== 'corpo') { const m = this.modelo('peca', s, n, p.ficha.pecas.corpo); p.pecas.set(s, { modelo: m, nome: n }); m.entrar(p); m.g.forEach((g, k) => g && p.anexar(m, k)); } p.punho(); return p; }
  avulso(gltf, nome) { const m = new Modelo(this.at, { lods: [{ url: '' }] }); m.g[0] = gltf; const id = nome.replace(/\.gl(b|tf)$/i, ''), p = new Personagem(this, { ...this.fichaDe(id), nome: id }, m); return p; } // arquivo solto pelo usuário
  atualizar(dt, camera) {
    camera.updateMatrixWorld(); this.f.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const cont = [0, 0, 0, 0];
    for (const p of this.vivos) { if (!p.raiz.parent) continue; /* guardado para reuso */ p.raiz.updateWorldMatrix(true, false); this.v.setFromMatrixPosition(p.raiz.matrixWorld); this.s.center.copy(this.v).y += p.altura / 2; this.s.radius = p.altura * 1.3; const dist = p.dist = this.v.distanceTo(camera.position); if (!p.externo) { p.visivel = dist < 14 || this.f.intersectsSphere(this.s); p.dentro.visible = p.visivel; } else if (p.corta) p.dentro.visible = dist < 16 || (dist < 210 && this.f.intersectsSphere(this.s)); p.atualizar(dt, dist, this.vies); if (p.visivel && p.raiz.visible) cont[p.nivel]++; }
    this.porNivel = cont; this.fusao?.quadro(); esculpir();
  }
}
