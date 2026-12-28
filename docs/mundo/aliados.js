// Quem anda e luta ao seu lado: segue em formação, escolhe inimigo, cai ferido e pode ser levantado. Quem não é levantado vai para Valhalla.
import { contorno } from './rodeio.js';
import { perigo, CALMA } from '../chars/alerta.js';
import { Anim, walk } from '../actors.js';
import { heightAt, blocked, soloAt, lerp } from '../world.js';
import * as L from '../vila/falas-lendas.js';
const R = Math.random, sort = (l) => l[(R() * l.length) | 0], dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rumo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), gira = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const GOLPE = { '1H_Melee_Attack_Chop': 0.42, '1H_Melee_Attack_Slice_Diagonal': 0.38 }, LUGAR = [[-1.7, -1.9], [1.7, -1.9], [-3, -3.2], [3, -3.2], [0, -4]];
export const SANGRA = 26; // segundos caído antes de morrer

export class Aliado {
  constructor(G, corpo, m, i) {
    Object.assign(this, { G, m, i, o: corpo.o, state: 'move', t: 0, cd: R(), rad: 0.42, alive: true, max: 110, tall: 1.9, falaT: 14 + R() * 30, alvo: null, vt: 0, yaw: 0 }); this.max = 105 + (G.lendas?.grau() || 0) * 12 + (m.lutas || 0) * 3; this.hp = this.max; this.pos = this.o.position; this.an = new Anim(this.o, corpo.clips); this.an.play('Idle'); G.scene.add(this.o); this.vir();
    const p = this.o.userData.personagem; if (p && !p.pecas.has('mao_d')) p.equipar('mao_d', m.lado === 'vilao' ? 'machado_01' : 'espada_01'); if (p) { p.recolher(true, true); this.an.livre = !!p.guardado; }
  }
  vir() { // aparece atrás de quem lidera
    const p = this.G.pl, [x, z] = LUGAR[this.i % 5], s = Math.sin(p.yaw), c = Math.cos(p.yaw); for (const k of [1, 0.6, 0.3, 0]) { const X = p.pos.x + (c * x + s * z) * k, Z = p.pos.z + (-s * x + c * z) * k, h = heightAt(X, Z); if (k && (blocked(X, h + 1, Z) || Math.abs(h - p.pos.y) > 2.5)) continue; this.pos.set(X, h, Z); break; } this.yaw = p.yaw;
  }
  fala(l, prio) { const { G } = this; if (!prio && G.time < (G.lendas.grita || 0)) return; const s = Array.isArray(l) ? sort(l) : l, d = 1.3 + s.length * 0.06; G.lendas.grita = G.time + d + (prio ? 0 : 5); G.hud.legenda(this.m.nome, s, d); G.audio.voz(this.m.sx || 'm', d - 0.3, 0.6, this.m.nome.length); }
  hurt(d, de, pesado) {
    if (!this.alive || this.state === 'caido') return 'miss'; const { G } = this, a = rumo(de.pos, this.pos); if (this.state !== 'golpe' && R() < 0.3) { G.fx.spark(this.pos.x, this.pos.y + 1.3, this.pos.z, 8); G.audio.clang(false); this.an.play('Block_Hit', { once: true, speed: 1.6, fade: 0.05, restart: true }); this.state = 'dor'; this.t = 0; return 'block'; }
    this.hp -= d * 0.85; G.fx.blood(this.pos.x, this.pos.y + 1.25, this.pos.z); walk(this.pos, Math.sin(a) * 0.35, Math.cos(a) * 0.35, this.rad); if (this.hp <= 0) { this.hp = 0; this.state = 'caido'; this.t = 0; this.an.play('Death_C_Skeletons', { once: true, speed: 1.1, fade: 0.08 }); this.fala(L.BANDO.cai, 1); G.hud.nota(`${this.m.nome} caiu. Levante antes que seja tarde`, false); return 'hit'; } if (pesado || this.state !== 'golpe') { this.state = 'dor'; this.t = 0; this.an.play('Hit_A', { once: true, speed: 1.5, fade: 0.06, restart: true }); } return 'hit';
  }
  stagger() { this.state = 'dor'; this.t = 0; }
  levantar() { this.hp = this.max * 0.55; this.state = 'dor'; this.t = -0.7; this.an.play('Idle', { fade: 0.7 }); this.m.leal = Math.min(100, (this.m.leal ?? 60) + 12); this.G.fx.heal(this.pos.x, this.pos.y, this.pos.z); this.fala(L.BANDO.volta, 1); }
  escolher() { const { G } = this; let m = null, md = 17; for (const e of [...G.enemies, ...(G.fauna?.hostis() || [])]) { if (!e.alive || ['buried', 'rise', 'back'].includes(e.state) || (e.state === 'idle' && e.dist > 12)) continue; const n = G.bandoVivo.filter((a) => a !== this && a.alvo === e).length, d = dist(e.pos, this.pos) + n * 3; if (d < md && dist(e.pos, G.pl.pos) < 24) { md = d; m = e; } } if (m && !this.alvo && R() < 0.35) this.fala(L.BANDO.luta[this.m.lado]); this.alvo = m; }
  vigiar(dt) { // o escudo sai das costas quando há perigo e volta quando tudo se acalma
    const p = this.o.userData.personagem; if (!p) return; this.alertaT = (this.alertaT || 0) - dt; if (this.alvo?.alive || this.state === 'golpe' || this.state === 'dor') this.alertaT = CALMA; else if ((this.vigiaT = (this.vigiaT || 0) - dt) < 0) { this.vigiaT = 0.3; if (perigo(this.G, this.pos.x, this.pos.z, 15)) this.alertaT = CALMA; } if (this.state !== 'caido') p.recolher(this.alertaT <= 0); this.an.livre = !!p.guardado;
  }
  atualizar(dt) {
    const { G, pos } = this, pl = G.pl; this.t += dt; this.cd -= dt; this.vigiar(dt); if ((this.vt -= dt) < 0) { this.vt = 0.4 + R() * 0.3; if (this.state === 'move') this.escolher(); } let vx = 0, vz = 0, face = null; const dp = dist(pos, pl.pos);
    if (this.state === 'caido') { if (this.t > SANGRA) { this.alive = false; G.lendas.perdeuUm(this); } } else {
      if (dp > 32 && !this.alvo) this.vir(); const e = this.alvo; if (e && !e.alive) this.alvo = null;
      if (this.state === 'dor') { if (this.t > 0.45) this.state = 'move'; }
      else if (this.state === 'golpe') { const a = this.an.t, k = GOLPE[this.atk]; if (e && a < k) { face = rumo(pos, e.pos); if (dist(pos, e.pos) > 1.3) { vx = Math.sin(this.yaw) * 2.6; vz = Math.cos(this.yaw) * 2.6; } } if (!this.fez && a >= k) { this.fez = true; G.audio.swing(false); if (e?.alive && dist(pos, e.pos) - (e.rad || 0.5) < 2.2) { e.hurt((13 + G.lendas.grau() * 2) * (0.85 + R() * 0.3), false, e.kind ? this : 'eu'); if (dp < 20) G.audio.hit(false); } } if (a > 0.86) { this.state = 'move'; this.cd = 0.7 + R() * 0.9; } }
      else if (e?.alive) { const d = dist(pos, e.pos) - (e.rad || 0.5); face = rumo(pos, d > 1.75 ? contorno(this, e.pos, this.rad, dt) : e.pos); if (d < 1.75 && this.cd < 0) { this.state = 'golpe'; this.t = 0; this.fez = false; this.atk = R() < 0.5 ? '1H_Melee_Attack_Chop' : '1H_Melee_Attack_Slice_Diagonal'; this.an.play(this.atk, { once: true, speed: 1.25, fade: 0.1, restart: true }); } else if (d > 1.5) { const v = d > 4 ? 5 : 2.4; vx = Math.sin(face) * v; vz = Math.cos(face) * v; this.an.play(v > 3 ? 'Running_A' : 'Walking_A', { speed: v / (v > 3 ? 4.2 : 1.6), fade: 0.2 }); } else this.an.play('Blocking', { fade: 0.2 }); }
      else { const [a, b] = LUGAR[this.i % 5], s = Math.sin(pl.yaw), c = Math.cos(pl.yaw), q = { x: pl.pos.x + c * a + s * b, z: pl.pos.z - s * a + c * b }, d = dist(pos, q), anda = this.indo ? d > 0.5 : d > 1.6; this.indo = anda; if (anda) { const v = d > 5 ? Math.min(8.4, d * 1.3) : d > 2.2 ? 3.9 : 1.7; face = rumo(pos, d > 2.5 ? contorno(this, q, this.rad, dt) : q); vx = Math.sin(face) * v; vz = Math.cos(face) * v; this.an.play(v > 2.6 ? 'Running_A' : 'Walking_A', { speed: v > 2.6 ? v / 4.6 : 1.05, fade: 0.25 }); } else { this.an.play('Idle', { fade: 0.3 }); if (this.hp < this.max) this.hp += dt * 4; if ((this.falaT -= dt) < 0) { this.falaT = 45 + R() * 60; if (dp < 9 && !G.vila?.papo) this.fala(L.BANDO.anda[this.m.lado]); } } }
      for (const o of [pl, ...G.bandoVivo]) if (o !== this) { const x = pos.x - o.pos.x, z = pos.z - o.pos.z, d = Math.hypot(x, z); if (d < 0.95 && d > 0.01) { vx += x / d * (0.95 - d) * 6; vz += z / d * (0.95 - d) * 6; } }
      walk(pos, vx * dt, vz * dt, this.rad); if (soloAt(pos.x, pos.z) < -0.7 && heightAt(pos.x, pos.z) < -0.7) this.vir(); if (face !== null) this.yaw = gira(this.yaw, face, 1 - Math.exp(-dt * 9));
    }
    pos.y = lerp(pos.y, heightAt(pos.x, pos.z), 1 - Math.exp(-dt * 18)); this.o.rotation.y = this.yaw; const ch = Math.hypot(pos.x - this.G.pl.pos.x, pos.z - this.G.pl.pos.z) < 24 ? this.o.userData.personagem?.chao : null; ch?.antes(); this.an.mx.update(dt); ch?.depois(dt, pos, this.yaw, this.alive === false || this.state === 'caido' ? 'chao' : 'pe');
  }
  sair() { this.G.scene.remove(this.o); this.o.userData.personagem?.descartar(); }
}
