// A noite na mata: olhos no escuro, lobos em bando, bandidos de tocaia e salteadores. Fogo e muros protegem; o amanhecer acaba com tudo.
import * as THREE from 'three';
import { soloAt, heightAt, slopeAt, blocked } from '../world.js';
import { fora } from './foras.js'; import { Draugr } from '../actors.js'; import { Bicho } from './fauna.js'; import { etiqueta } from './mortos-rede.js';
const R = Math.random, rr = (a, b) => a + R() * (b - a), sort = (l) => l[(R() * l.length) | 0], dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const CAI = [['A noite caiu', 'A mata agora é dos lobos e dos ladrões. Fique perto do fogo ou dentro dos muros'], ['Escureceu', 'Alguém anda entre as árvores. Os guardas fecham a roda no portão']];
const LADROES = [['viloes-18', 'pirata'], ['viloes-11', 'pirata'], ['viloes-03', 'pirata']], PARES = 9;
export const etiquetaMorto = () => 'n' + etiqueta().slice(1);

export class Noite {
  constructor(G, M, touch) { Object.assign(this, { G, M, touch, prox: 25, era: null, L: [], lobos: [], t: 0, olhosT: 0 }); G.noite = this; }
  get ativa() { return (this.G.hora || 0) > 2.3; }
  naMata(p) { // longe dos muros, das cabanas e de qualquer fogo aceso
    const { G } = this, v = G.vila; if (!v?.r || this.M.noMar() || G.alem || G.bar?.aqui(p, 40) || soloAt(p.x, p.z) < 1) return false; if (dist(p, v.centro) < (v.r.alcance || 49) + 9) return false; const P = v.r.porto; if (dist(p, P.entrada) < 16) return false;
    if ((v.r.cabanas || []).some((c) => dist(c.cabana, p) < 15)) return false; return !G.world.fires.some((f) => f.lit && !f.lava && Math.abs(f.x - p.x) < 11 && Math.abs(f.z - p.z) < 11);
  }
  lugar(p, d0, d1, L = []) { const { G } = this; for (let k = 0; k < 50; k++) { const a = R() * 6.28, d = rr(d0, d1), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (soloAt(x, z) < 1.4 || Math.abs(soloAt(x, z) - p.y) > 7 || slopeAt(x, z) > 0.6 || blocked(x, heightAt(x, z) + 1, z) || L.some((q) => dist(q, { x, z }) < 2)) continue; if (G.vila && dist({ x, z }, G.vila.centro) < 52) continue; return { x, z }; } return null; }
  forca() { const { G } = this; return Math.min(2, Math.floor((G.save.kills || 0) / 25)) + ((G.bandoVivo?.length || 0) > 1 ? 1 : 0); }
  // ---------- os três perigos ----------
  alcateia(p) {
    const { G } = this, F = G.fauna; if (!F?.modelos?.lobo) return false; const q = this.lugar(p, 27, 36); if (!q) return false; const bando = [], n = (this.touch ? 2 : 3) + (this.forca() > 1 ? 1 : 0);
    for (let i = 0; i < n; i++) { const b = new Bicho(F, 'lobo', q.x + rr(-3, 3), q.z + rr(-3, 3), bando); b.branco = this.M.casa === 'vetrheim'; b.ilha = this.M.casa; b.cx = q.x; b.cz = q.z; b.noturno = true; bando.push(b); F.lista.push(b); this.lobos.push(b); }
    G.audio.uivo?.(); F.som(bando[0], 3); G.hud.nota('Uivos muito perto', false); setTimeout(() => { for (const b of bando) if (b.alive && this.ativa) b.atacar(G.pl); }, 2600); return true;
  }
  bandidos(p) {
    const { G } = this, n = (this.touch ? 2 : 2 + (R() < 0.5 ? 1 : 0)) + Math.min(1, this.forca()), L = []; for (let i = 0; i < n; i++) { const q = this.lugar(p, 6.5, 12, L); if (q) L.push(q); } if (!L.length) return false; G.audio.noise?.(1500, 500, 0.5, 0.35); G.hud.nota('Galhos estalam perto de você', false);
    L.forEach((q, i) => { const g = etiquetaMorto(), k = i === 0 && (this.forca() || G.save.lit?.length || R() < 0.25) ? 'warrior' : 'minion', e = new Draugr(fora(G, k, g), G, k, q.x, q.z, 'noite', true); e.gid = g; if (L.length === 2 && G.save.lit?.length) e.pesar(1.25); /* em dupla, dois dos bons */ G.enemies.push(e); this.L.push(e); setTimeout(() => { if (e.alive && !e.gone && e.state === 'buried') e.rise(); }, 700 + i * 650); }); return true;
  }
  salteadores(p) {
    const { G } = this, L = G.lacos, ids = LADROES.slice(0, this.touch ? 2 : 3); if (!L.pronto(...ids.map((x) => x[0]))) return false; const l = L.bando(ids, 'rua', p, 13, 19); if (!l.length) return false; G.hud.toast('Emboscada!', 'Salteadores esperavam no escuro', 3); G.hud.legenda('Salteador', sort(['Bolsa no chão e mãos onde eu veja!', 'Bonita noite para andar sem ninguém por perto.', 'Você ouviu lobos? Eram nós.']), 3.5); return true;
  }
  // ---------- olhos que somem quando você chega perto ----------
  olhos(dt, on) {
    const { G } = this; if (!this.pt) { if (!on) return; const n = PARES * 2, g = new THREE.BufferGeometry(); this.pos = new Float32Array(n * 3); this.cor = new Float32Array(n * 3); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.cor, 3)); this.pt = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.15, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.pt.frustumCulled = false; G.scene.add(this.pt); this.par = Array.from({ length: PARES }, () => ({ k: 0, ate: 0 })); }
    this.pt.visible = on || this.par.some((q) => q.k > 0.02); if (!this.pt.visible) return; const p = G.pl.pos, t = G.time;
    this.par.forEach((q, i) => { const longe = q.x === undefined || dist(q, p) > 46; if ((longe || (q.k < 0.02 && t > q.ate)) && on) { const a = R() * 6.28, d = rr(12.5, 25), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (soloAt(x, z) < 1.4 || [0.3, 0.55, 0.8].some((k) => blocked(p.x + (x - p.x) * k, heightAt(x, z) + 1.2, p.z + (z - p.z) * k)) || G.world.fires.some((f) => f.lit && dist(f, { x, z }) < 12)) { q.ate = t + 0.5; q.k = 0; q.x = undefined; return; } Object.assign(q, { x, z, y: heightAt(x, z) + rr(0.9, 1.5), k: 0, ate: t + rr(5, 14), pisca: t + rr(1, 4), verm: R() < 0.25 }); }
      if (q.x === undefined) return; const viva = on && t < q.ate && dist(q, p) > 8.5; q.k += ((viva ? 1 : 0) - q.k) * Math.min(1, dt * (viva ? 1.5 : 6)); if (t > q.pisca + 0.14) q.pisca = t + rr(1.2, 5); const l = t > q.pisca ? 0 : q.k * 2.6, a = Math.atan2(p.x - q.x, p.z - q.z), s = Math.cos(a) * 0.075, c = -Math.sin(a) * 0.075; for (const [j, m] of [[0, 1], [1, -1]]) { const k = (i * 2 + j) * 3; this.pos[k] = q.x + s * m; this.pos[k + 1] = q.y; this.pos[k + 2] = q.z + c * m; this.cor[k] = l * (q.verm ? 1 : 0.85); this.cor[k + 1] = l * (q.verm ? 0.12 : 0.7); this.cor[k + 2] = l * (q.verm ? 0.04 : 0.18); } });
    this.pt.geometry.attributes.position.needsUpdate = true; this.pt.geometry.attributes.color.needsUpdate = true;
  }
  atualizar(dt) {
    const { G, M } = this, pl = G.pl; if (G.mode !== 'play') return; const n = this.ativa, quieto = G.historia?.quieto, p = pl.pos; if (this.era === null) this.era = n;
    if (n !== this.era) { this.era = n; if (n) { this.prox = rr(16, 30); if (!M.noMar() && !quieto) { G.hud.toast(...sort(CAI), 5); G.audio.uivo?.(); } } else { if (!M.noMar() && !quieto) G.hud.toast('Amanheceu', 'Os ladrões voltaram para os esconderijos', 3.5); this.acabar(); } }
    if ((this.segT = (this.segT || 0) + dt) > 0.5) { const d = this.segT; this.segT = 0; this.mata = n && !quieto && !pl.dead && this.naMata(p); this.limpar();
      if (this.mata && !G.cerco?.ativo && pl.state !== 'pesca' && !G.vila.papo) { const luta = G.enemies.some((e) => e.alive && e.dist < 30 && e.state !== 'buried') || (G.fauna?.hostis().length || 0) > 0; if (!luta) this.prox -= d; if (this.prox < 0) { const x = R(), o = x < 0.42 ? ['alcateia', 'bandidos'] : x < 0.8 ? ['bandidos', 'alcateia'] : ['salteadores', 'bandidos']; for (const k of o) if (this[k](p)) break; this.prox = rr(38, 75); } else if (!luta && R() < 0.025) G.audio.uivo?.(); } }
    this.olhos(dt, !!this.mata);
  }
  acabar() { const { G } = this; for (const e of this.L) if (e.alive && !e.gone) { if (dist(e.pos, G.pl.pos) < 45 && e.state !== 'buried') { if (e.state !== 'foge') { e.state = 'foge'; e.t = 0; } continue; } if (e.gid) G.juntos?.morreu(e.gid); e.alive = false; G.lacos.sumir(e); } this.L = []; G.enemies = G.enemies.filter((e) => !e.gone); for (const b of this.lobos) if (b.alive) { b.estado = 'pasta'; b.alvo = null; b.assustar(G.pl.pos, true); } }
  zerar() { this.L = []; this.era = null; this.prox = 25; const F = this.G.fauna; if (F) for (const b of this.lobos) { if (b.vis) F.guardar(b); F.lista = F.lista.filter((x) => x !== b); } this.lobos = []; }
  limpar() { // quem ficou para trás some longe dos olhos
    const { G } = this, p = G.pl.pos; if (this.L.length) { let f = false; this.L = this.L.filter((e) => { if (e.gone || !e.alive) return false; if (dist(e.pos, p) > 85) { G.lacos.sumir(e); f = true; return false; } return true; }); if (f) G.enemies = G.enemies.filter((e) => !e.gone); }
    if (this.lobos.length) this.lobos = this.lobos.filter((b) => { const d = dist(b.pos, p); if (d > 110 || (!b.alive && b.sumiu) || (!this.ativa && d > 60)) { const F = G.fauna; if (b.vis) F.guardar(b); F.lista = F.lista.filter((x) => x !== b); return false; } return true; });
  }
}
