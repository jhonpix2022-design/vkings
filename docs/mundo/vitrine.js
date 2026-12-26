// Ferraria com mercadoria de verdade: as peças penduradas e na bancada são as que o ferreiro vende naquele reino.
import * as THREE from 'three';
import { assentar } from '../cenario/assentar.js'; import { folga } from '../chars/fusao.js';
import { FORJA, ITENS, SLOTS } from './arsenal.js'; import { soloAt } from '../world.js'; import { CORES_PECA } from '../chars/catalogo.js'; import { ESCUDO } from '../chars/personagem.js';
const PI = Math.PI, CORES = { couro: '#6b4a30', metal: '#b9bec4', tecido: '#7a2219' };
export class Vitrine {
  constructor(G) { this.G = G; this.feitas = new Map(); }
  atualizar(p) { // monta quando alguém se aproxima e some de longe
    for (const r of this.G.reinos) { const f = r.cidade?.negocios?.ferraria; if (!f) continue; const d = Math.hypot(f.x - p.x, f.z - p.z), g = this.feitas.get(r.id); if (g) g.visible = d < 48; else if (d < 60) this.montar(r.id, f); }
  }
  montar(id, f) {
    const g = new THREE.Group(), L = (FORJA[id] || []).map((i) => ITENS[i]).filter(Boolean).sort((a, b) => b.preco - a.preco), de = (s, k) => L.filter((d) => d.slot === s && (!k || k.test(d.peca))); g.position.set(f.x, soloAt(f.x, f.z), f.z); g.rotation.y = f.yaw; this.feitas.set(id, g); this.G.scene.add(g);
    const T = []; de('arma', /machado|espada|martelo/).slice(0, 7).forEach((d, i) => T.push([d, 'parede', -1.25 + i * 0.46])); de('arma', /lanca/).slice(0, 2).forEach((d, i) => T.push([d, 'canto', i])); de('escudo').slice(0, 4).forEach((d, i) => T.push([d, 'escudo', i])); de('elmo').slice(0, 3).forEach((d, i) => T.push([d, 'elmo', i])); de('arma', /faca/).slice(0, 3).forEach((d, i) => T.push([d, 'faca', i]));
    g.pronta = Promise.all(T.map(([d, onde, k]) => this.por(g, d, onde, k).catch(() => 0))).then(async () => { await this.G.elenco.mat.prontas(); await folga(); assentar(g, { serve: () => true }); });
  }
  async por(g, d, onde, k) {
    const sis = this.G.elenco?.sis, mod = sis?.modelo('peca', SLOTS[d.slot][1], d.peca, 'homem'); if (!mod) return; const n = await mod.pedir(1, 2), cena = mod.g[n]?.scene; if (!cena) return; cena.updateMatrixWorld(true); mod.entrar(this); // fica retida: a loja sempre a mostra
    const o = new THREE.Group(), cx = new THREE.Box3(), b = new THREE.Box3(), M = new THREE.Matrix4(); cena.traverse((m) => { if (!m.isMesh) return; const c = new THREE.Mesh(m.geometry, sis.mat.de(m.material, { ...CORES, ...CORES_PECA[d.peca] }, !!m.geometry.attributes.color)); if (m.isSkinnedMesh) M.multiplyMatrices(m.skeleton.bones[0].matrixWorld, m.skeleton.boneInverses[0]); else M.copy(m.matrixWorld); c.applyMatrix4(M); c.updateMatrix(); m.geometry.boundingBox || m.geometry.computeBoundingBox(); cx.union(b.copy(m.geometry.boundingBox).applyMatrix4(c.matrix)); c.castShadow = c.receiveShadow = true; o.add(c); });
    const w = new THREE.Group(), c = cx.getCenter(new THREE.Vector3()); w.add(o);
    if (onde === 'parede') { const esp = /espada/.test(d.peca); o.position.set(0, esp ? -cx.min.y : -cx.max.y, 0); if (esp) { o.rotation.z = PI; o.position.y = cx.min.y; } w.position.set(k, 2.0, -2.33); w.rotation.z = 0; } // lâmina da espada para baixo; machado e martelo pela cabeça
    else if (onde === 'canto') { o.position.set(0, -cx.min.y, 0); w.position.set(2.35 + k * 0.28, 0.02, -2.02); w.rotation.set(-0.16, 0, 0); }
    else if (onde === 'escudo') { o.scale.set(ESCUDO, ESCUDO, 1); const [x, y, z, ry] = [[-2.15, 1.72, -2.36, 0], [-2.93, 1.6, -1.35, PI / 2], [-2.93, 1.6, -0.55, PI / 2], [2.3, 2.02, -2.36, 0]][k]; w.position.set(x, y, z); w.rotation.y = ry; }
    else if (onde === 'elmo') { o.position.set(-c.x, -cx.min.y, -c.z); w.position.set(2.34, 0.765, -0.45 + k * 0.42); w.rotation.y = PI * 0.18; }
    else { o.position.set(-c.x, -c.y, -c.z); w.rotation.set(-PI / 2, 0, 0.2 * (k - 1)); w.position.set(1.99, 0.782, -0.5 + k * 0.42); }
    g.add(w);
  }
  anexar() {} // LODs que chegam depois não mudam a vitrine
}
