// Um chefe em cada reino: covil, ataques de área com aviso no chão, recompensa e o que o povo fala depois.
import * as THREE from 'three';
import { heightAt, blocked, addCircle, brilho, tune } from '../world.js';
import { pedraRunica } from '../cenario/obras.js'; import { folga } from '../chars/fusao.js';
import { rocha, pintar } from '../cenario/formas.js';
import { Draugr } from '../actors.js';
import { ITENS } from './arsenal.js';
const $ = (q) => document.querySelector(q), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), R = Math.random, VOLTA = 45 * 60e3; // o covil volta a ter dono 45 minutos depois
export const CHEFES = {
  skogar: { n: 1, id: 'monstros-08', kind: 'troll', nome: 'Grimr, o Troll de Pedra', covil: 'Covil do troll', premio: 'quebra', cor: [1.5, 1.05, 0.55], grito: 'O chão treme quando ele acorda', eco: [['O troll da mata caiu.', 'Caiu de quê?', 'De golpe. O forasteiro foi até lá.', 'Então dá para cortar lenha em paz.'], ['Ouvi pedra rolando na mata.', 'Era o troll morrendo.', 'Quem fez isso?', 'Quem acabou de passar.']] },
  vetrheim: { n: 2, id: 'monstros-03', kind: 'gelo', nome: 'Hrimnir, o Jotun de Gelo', covil: 'Covil do jotun', premio: 'presa', cor: [0.5, 1.4, 2.6], grito: 'O ar congela à sua volta', eco: [['O jotun de gelo morreu.', 'E o inverno?', 'Continua. Mas agora é só frio.', 'Um brinde a quem subiu lá.'], ['Meu avô fugiu daquele jotun.', 'E o forasteiro?', 'Não fugiu.']] },
  eldmark: { n: 3, id: 'monstros-09', kind: 'fogo', nome: 'Eldur, o Jotun de Fogo', covil: 'Covil do jotun', premio: 'ragnarok', cor: [3, 0.9, 0.2], grito: 'A terra abre em brasa', eco: [['A montanha ficou quieta.', 'O jotun de fogo caiu.', 'Pela mão de quem?', 'Do forasteiro. Tem a barba chamuscada.'], ['Vi a fumaça parar.', 'Mataram Eldur.', 'Ninguém mata Eldur.', 'Alguém matou.']] },
};
const anel = new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), disco = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), sinal = (cor, op) => new THREE.MeshBasicMaterial({ color: new THREE.Color(...cor), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
export class Chefes {
  constructor(G, M) { Object.assign(this, { G, M, lugares: {}, zonas: [], vivo: null, t: 0 }); G.chefes = this; }
  get b() { return this.M.bolsa.chefes ||= {}; }
  lugar(r) { const q = r.I.covil; return this.lugares[r.id] ||= q && { x: r.I.x + q.x, z: r.I.z + q.z }; } // clareira aberta no plantio da mata (ilhas.js)
  async enfeitar(r, p) { // círculo de pedras de runa, uma pedra por vez para não segurar o quadro
    if (r.covilO) return; const C = CHEFES[r.id], g = r.covilO = new THREE.Group(), luz = brilho(); luz.color.setRGB(...C.cor).multiplyScalar(0.8); this.G.scene.add(g); for (let k = 0; k < 7; k++) { await folga(); const a = k / 7 * 6.283 + 0.4, x = p.x + Math.cos(a) * 13.5, z = p.z + Math.sin(a) * 13.5, h = heightAt(x, z); if (h < 0.8 || blocked(x, h + 1, z)) continue; const o = pedraRunica(this.G.cen, 2.3 + (k * 7 % 5) * 0.34, luz); o.position.set(x, h - 0.1, z); o.rotation.y = Math.atan2(p.x - x, p.z - z); g.add(o); addCircle(x, z, 0.75); }
  }
  gid(C) { return 'h' + (0xc0000000 + C.n * 0x1000000 + Math.floor(Date.now() / VOLTA) % 0xffffff).toString(16).padStart(8, '0'); }
  morto(r) { return Date.now() < (this.b[r.id]?.ate || 0); }
  marcas() { return this.G.reinos.filter((r) => CHEFES[r.id] && this.lugar(r)).map((r) => ({ ...this.lugar(r), nome: CHEFES[r.id].covil, morto: this.morto(r) })); }
  destino() { const r = this.r; return r && this.d < 170 && !this.morto(r) ? this.lugar(r) : null; }
  nascer(r, C, p) {
    const { G } = this, gid = this.gid(C); if (G.juntos?.mortos?.has(gid) || G.enemies.some((e) => e.gid === gid && !e.gone)) return; const m = { ...G.models, fabrica: { [C.kind]: this.M.fab(C.id) } }, e = new Draugr(m, G, C.kind, p.x, p.z, 'covil', false); e.gid = gid; e.yaw = Math.atan2(r.V.x - p.x, r.V.z - p.z); G.enemies.push(e); return e;
  }
  limpar(e) { e.gone = true; this.G.scene.remove(e.o); e.o.userData.personagem?.descartar(); e.mats.forEach((m) => m.dispose()); e.eye.dispose(); this.G.enemies = this.G.enemies.filter((x) => x !== e); }
  recomecar() { for (const e of this.G.enemies.filter((x) => x.K.magia && !x.reflexo)) this.limpar(e); this.zonas.forEach((z) => this.apagar(z)); this.zonas = []; if (this.G.boss?.K.magia) this.barra(null); }
  barra(e) { const { G } = this; if (e) { const C = CHEFES[this.r.id]; if (G.boss !== e) { G.boss = e; $('#boss strong').textContent = C.nome; $('#boss').classList.add('on'); } } else if (G.boss?.K.magia) { G.boss = null; $('#boss').classList.remove('on'); $('#boss strong').textContent = 'Jarl Hrafnar, Senhor dos Matadores'; } }
  atualizar(dt) {
    this.mover(dt); if ((this.t -= dt) > 0) return; this.t = 0.4; const { G, M } = this, pl = G.pl, r = M.noMar() || G.alem ? null : G.reinos.find((x) => x.id === M.casa && CHEFES[x.id] && dist(x.I, pl.pos) < 260), e = G.enemies.find((x) => x.K.magia && !x.gone);
    this.r = r || (e && this.r); this.d = 1e9; if (!r) { if (e && !e.reflexo) this.limpar(e); this.barra(null); return; }
    const C = CHEFES[r.id], p = this.lugar(r); if (!p) return; const d = this.d = dist(p, pl.pos); if (d < 200) this.enfeitar(r, p); const pronto = d < 190 && G.lacos.pronto(C.id) && M.fab;
    if (!e) { this.barra(null); if (pronto && d < 125 && d > 16 && !this.morto(r) && G.mode === 'play') this.nascer(r, C, p); } else if (d > 210 && !e.reflexo && e.alive) this.limpar(e);
    if (e?.alive && d < 60 && this.avisei !== r.id) { this.avisei = r.id; G.hud.toast(C.covil, C.grito, 4); G.audio.roar(); }
    const luta = e && e.dist < 46 && (e.alive ? !['idle', 'back', 'buried'].includes(e.state) : e.t < 3); if (luta) this.barra(e); else this.barra(null); if (e && !luta && d > 90) this.avisei = null;
  }
  // ---------- ataques de área: cada jogador vê e desvia dos seus ----------
  magia(e) {
    const { G } = this, p = G.pl.pos, C = Object.values(CHEFES).find((c) => c.kind === e.kind); if (!C || G.pl.dead || dist(p, e.pos) > 30) return; const n = e.half ? 6 : 4, v = G.pl.v;
    for (let k = 0; k < n; k++) { let x, z, esp = 1.15 + k * 0.2; if (e.K.magia === 'gelo') { const a = Math.atan2(p.x - e.pos.x, p.z - e.pos.z), d = 3 + k * 2.6; x = e.pos.x + Math.sin(a) * d; z = e.pos.z + Math.cos(a) * d; esp = 0.8 + k * 0.17; } else if (!k) { x = p.x + v.x * 0.5; z = p.z + v.z * 0.5; } else { const a = k / n * 6.283 + R(), d = 2.6 + R() * 3.6; x = p.x + Math.sin(a) * d; z = p.z + Math.cos(a) * d; } this.zona(e, C, x, z, e.K.magia === 'gelo' ? 1.9 : 2.1, esp); } G.audio.whoosh();
  }
  furia(e) { const C = CHEFES[this.r?.id]; this.G.audio.roar(); this.G.shake(0.8); this.G.hud.toast(`${(C?.nome || 'O chefe').split(',')[0]} se enfurece`, 'Fique longe das marcas no chão', 2.6); e.magiaT = 0; }
  zona(e, C, x, z, r, esp) {
    const { G } = this, y = heightAt(x, z), g = new THREE.Group(), a = new THREE.Mesh(anel, sinal(C.cor, 0.75)), b = new THREE.Mesh(disco, sinal(C.cor, 0.22)); a.scale.setScalar(r); b.scale.setScalar(0.01); const N = new THREE.Vector3(heightAt(x - 1, z) - heightAt(x + 1, z), 2, heightAt(x, z - 1) - heightAt(x, z + 1)).normalize(); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), N); g.position.set(x, y + 0.3, z); g.add(a, b); G.scene.add(g); const q = { e, C, x, y, z, r, esp, t: 0, g, b, tipo: e.K.magia };
    if (q.tipo === 'pedra') { q.o = this.pedra(); q.o.position.set(x, y + 22, z); q.o.rotation.set(R() * 6, R() * 6, 0); G.scene.add(q.o); } if (q.tipo === 'gelo') { q.o = this.gelo(); q.o.position.set(x, y - 2.6, z); q.o.rotation.y = R() * 6; G.scene.add(q.o); } this.zonas.push(q);
  }
  pedra() { this.gP ||= pintar(rocha(4, 7.3), '#ffffff'); const m = new THREE.Mesh(this.gP, this.G.cen.pedra()); m.scale.setScalar(0.95); m.castShadow = true; return m; }
  gelo() { // lascas de gelo que rompem o chão
    if (!this.gG) { this.gG = []; this.mG = tune(new THREE.MeshStandardMaterial({ color: '#9fd2ec', roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.86, flatShading: true, emissive: '#1c5a86', emissiveIntensity: 0.35 }), 'base'); for (let k = 0; k < 9; k++) { const c = k ? 0.55 + R() * 0.75 : 0, h = k ? 1 + R() * 1.1 : 2.5, g = new THREE.CylinderGeometry(0.02, 0.17 + h * 0.06, h, 6, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.8 + R() * 0.4), p.getY(i), p.getZ(i) * (0.8 + R() * 0.4)); g.translate(0, h / 2, 0).rotateZ(-c * 0.42).translate(c, 0, 0).rotateY(k * 0.79 + R() * 0.3); this.gG.push(g); } }
    const g = new THREE.Group(); for (const q of this.gG) { const m = new THREE.Mesh(q, this.mG); m.castShadow = true; g.add(m); } return g;
  }
  apagar(z) { z.g.removeFromParent(); z.g.children.forEach((m) => m.material.dispose()); z.o?.removeFromParent(); }
  mover(dt) {
    const { G } = this, pl = G.pl, f = this.r?.id === 'eldmark' && G.enemies.find((x) => x.kind === 'fogo' && x.alive); if (f && f.dist < 55 && R() < dt * 26) G.fx.flame(f.pos.x + (R() - 0.5) * 0.9, f.pos.y + 0.5 + R() * 2.4, f.pos.z + (R() - 0.5) * 0.9, 0.42); if (!this.zonas.length) return; this.zonas = this.zonas.filter((z) => {
      z.t += dt; const k = Math.min(1, z.t / z.esp); if (!z.foi) { z.b.scale.setScalar(Math.max(0.01, k * z.r)); z.g.children[0].material.opacity = 0.5 + Math.sin(z.t * 14) * 0.25; if (z.tipo === 'pedra') { const q = Math.max(0, 1 - k); z.o.position.y = z.y + 0.35 + q * (2 - q) * 22; z.o.rotation.x += dt * 4; } else if (z.tipo === 'fogo' && R() < k * 0.6) G.fx.flame(z.x + (R() - 0.5) * z.r, z.y, z.z + (R() - 0.5) * z.r, 0.25 + k * 0.3);
        if (k >= 1) { z.foi = z.t; z.g.visible = false; const perto = dist(pl.pos, z) < 26; if (z.tipo === 'fogo') { G.fx.burst(z.x, z.y, z.z); if (perto) G.audio.ignite?.call({ noise: G.audio.noise.bind(G.audio), horn() {} }); } else { G.fx.ring(z.x, z.y, z.z, z.r + 0.8, z.C.cor); if (perto) z.tipo === 'gelo' ? G.audio.clang(true) : G.audio.slam(); } if (perto) G.shake(0.35);
          if (!pl.dead && dist(pl.pos, z) < z.r && Math.abs(pl.pos.y - z.y) < 1.7) { const h = pl.hurt(z.e.K.dmg * (z.tipo === 'gelo' ? 0.75 : 0.95), { pos: { x: z.x, y: z.y, z: z.z }, tall: 1, stagger() {} }, true); if (h === 'hit' && z.tipo === 'gelo') { pl.frioT = 2.6; G.hud.nota('Suas pernas congelaram por um instante', false); } } } }
      else { const d = z.t - z.foi; if (z.tipo === 'fogo') { if (d < 0.7) for (let i = 0; i < 2; i++) G.fx.flame(z.x + (R() - 0.5) * z.r * 1.4, z.y, z.z + (R() - 0.5) * z.r * 1.4, 0.8 * (1 - d)); } else if (z.tipo === 'gelo') z.o.position.y = z.y - 2.6 * (1 - Math.min(1, d * 9)) - Math.max(0, d - 1.5) * 2.6; else if (d > 1.6) z.o.position.y -= dt * 1.4; if (d > (z.tipo === 'fogo' ? 0.8 : 2.6)) { this.apagar(z); return false; } }
      return true; });
  }
  // ---------- vitória ----------
  caiu(e) {
    const { G, M } = this, r = G.reinos.find((x) => CHEFES[x.id]?.kind === e.kind); if (!r) return; const C = CHEFES[r.id], b = this.b, primeira = !b[r.id]?.n, perto = dist(e.pos, G.pl.pos) < 70; this.zonas.forEach((z) => this.apagar(z)); this.zonas = []; b[r.id] = { n: (b[r.id]?.n || 0) + (perto ? 1 : 0), ate: (Math.floor(Date.now() / VOLTA) + 1) * VOLTA }; if (!perto) return M.keep();
    const o = primeira ? 220 : 90; M.bolsa.ouro += o; G.audio.moeda(); G.audio.horn(); G.shake(0.9); G.hud.pop(e.pos, `+${o} ouro`, 'big', 3); G.hud.toast(`${C.nome.split(',')[0]} caiu`, primeira ? `${r.nome} inteiro vai saber disso` : 'O covil fica em paz por um tempo', 5); if (primeira && ITENS[C.premio]) setTimeout(() => G.arsenal.achou(C.premio, 'Estava no covil'), 3200);
    G.lacos.feito('fera'); G.vila?.honra?.(primeira ? 8 : 3); M.bolsa.fama[r.id] = Math.min(100, (M.bolsa.fama[r.id] || 0) + (primeira ? 14 : 4)); b[r.id].eco = G.save.time; G.lacos.comemorar?.('fera'); M.keep();
  }
  boato(v) { const q = this.b[v.r?.id]; if (q?.eco === undefined || G0(this) - q.eco > 1500 || R() > 0.35) return null; const L = CHEFES[v.r.id].eco; return L[(R() * L.length) | 0]; }
}
const G0 = (c) => c.G.save.time;
