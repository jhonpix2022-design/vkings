// Bichos com vontade própria: pastam em bando, farejam, fogem, caçam uns aos outros e defendem o território.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as clonar } from 'three/addons/utils/SkeletonUtils.js';
import { materialPelo } from './pelo.js';
import { ILHAS, soloAt, slopeAt, dirtAt, collide } from '../world.js'; import { contorno, muro } from './rodeio.js';
const R = Math.random, ang = (d) => Math.atan2(Math.sin(d), Math.cos(d)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rr = (a, b) => a + R() * (b - a);
// medo: a que distância nota o perigo; corre: m/s; bravo: ataca em vez de fugir
export const ESPECIE = {
  cervo: { nome: 'Cervo', hp: 135, corre: 11, medo: 27, pele: 1, carne: 5, preco: 16, larg: 0.42, comp: 1.0, altura: [0.75, 1.75], peito: 1.15 },
  corca: { nome: 'Corça', hp: 85, corre: 11.8, medo: 29, pele: 1, carne: 3, preco: 10, larg: 0.36, comp: 0.85, altura: [0.6, 1.45], peito: 0.95 },
  javali: { nome: 'Javali', hp: 230, corre: 8.8, medo: 13, pele: 1, carne: 4, preco: 34, larg: 0.4, comp: 0.8, altura: [0.1, 1], peito: 0.55, dano: 22, bravo: 10 },
  lobo: { nome: 'Lobo', hp: 130, corre: 9.6, medo: 20, pele: 1, carne: 1, preco: 21, larg: 0.32, comp: 0.75, altura: [0.1, 1], peito: 0.62, dano: 14, bravo: 22, cacador: ['corca', 'lebre'] },
  raposa: { nome: 'Raposa', hp: 40, corre: 9.8, medo: 20, pele: 1, carne: 0, preco: 13, larg: 0.24, comp: 0.5, altura: [0, 0.62], peito: 0.34, cacador: ['lebre'] },
  urso: { nome: 'Urso', hp: 720, corre: 9.2, medo: 0, pele: 2, carne: 8, preco: 90, larg: 0.6, comp: 1.1, altura: [0.1, 1.45], peito: 0.85, dano: 36, bravo: 14 },
  lebre: { nome: 'Lebre', hp: 14, corre: 10, medo: 14, pele: 1, carne: 1, preco: 4, larg: 0.2, comp: 0.3, altura: [0, 0.42], peito: 0.18 },
};
const VIDA = { skogar: [['cervo', 1, 'corca', 3], ['cervo', 1, 'corca', 4], ['cervo', 2], ['corca', 3], ['javali', 3], ['javali', 2], ['javali', 1], ['lobo', 4], ['lobo', 3], ['raposa', 1], ['raposa', 1], ['raposa', 2], ['urso', 1], ['urso', 1], ['lebre', 3], ['lebre', 2], ['lebre', 2], ['lebre', 3]], vetrheim: [['lobo', 4], ['lobo', 3], ['urso', 1], ['lebre', 3], ['lebre', 2], ['cervo', 2], ['raposa', 1]], galdrheim: [['cervo', 1, 'corca', 2], ['corca', 3], ['lebre', 3], ['lebre', 2], ['raposa', 1], ['javali', 2], ['lobo', 2]], eldmark: [['javali', 2], ['javali', 2], ['raposa', 2], ['urso', 1], ['lebre', 2]], hrafnvik: [['corca', 3], ['lebre', 2], ['lebre', 2], ['raposa', 1]] };
const BRANCO = { lobo: [2.3, 2.45, 2.75], urso: [9, 12, 17], lebre: [2.1, 2.5, 3.2], raposa: [1.6, 5, 12] }, UMA = new Set(['ataca', 'uiva', 'dano', 'morre', 'deita']);

class Visual { // esqueleto, três níveis de malha e camadas de pelo
  constructor(F, esp, branco) {
    const g = F.modelos[esp], h = this.h = g.asset.extras.altura; this.o = clonar(g.scene); this.nv = [0, 1, 2].map((i) => this.o.getObjectByName('nivel' + i)); this.cascas = []; const k = esp + (branco ? 'B' : ''), M = F.pelos[k] ||= (() => { const tinta = branco ? new THREE.Color(...BRANCO[esp]) : { urso: new THREE.Color(1.7, 1.55, 1.4), javali: new THREE.Color(1.6, 1.5, 1.4) }[esp], a = [materialPelo({ fio: 1.1 / h, tinta })]; for (let i = 1; i <= F.nCascas; i++) a.push(materialPelo({ fio: 1.1 / h, casca: i / F.nCascas, longo: 0.022 * h, tinta })); return a; })();
    for (const m of this.nv) { m.material = M[0]; m.receiveShadow = true; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, h * 0.45, 0), h * 1.25); m.visible = false; } this.nv[0].castShadow = this.nv[1].castShadow = true;
    for (let i = 1; i <= F.nCascas; i++) { const c = new THREE.SkinnedMesh(this.nv[0].geometry, M[i]); c.bind(this.nv[0].skeleton, this.nv[0].bindMatrix); c.boundingSphere = this.nv[0].boundingSphere; c.visible = false; this.nv[0].parent.add(c); this.cascas.push(c); }
    this.mx = new THREE.AnimationMixer(this.o); this.a = {}; for (const c of g.animations) this.a[c.name] = this.mx.clipAction(c); this.n = -1; this.resto = 0;
  }
  tocar(c, vel, de = 0) { const a = this.a[c]; if (this.cur === c) { a.timeScale = vel; return; } const p = this.a[this.cur], una = UMA.has(c); a.reset(); a.setLoop(una ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = una; a.timeScale = vel; a.setEffectiveWeight(1).play(); if (de) a.time = de; if (p) p.crossFadeTo(a, 0.22, false); this.cur = c; }
  nivel(n, d) { const casca = n === 0 ? (d < 9 ? this.cascas.length : d < 20 ? Math.ceil(this.cascas.length / 2) : 0) : 0; if (n === this.n && casca === this.nc) return; this.n = n; this.nc = casca; this.nv.forEach((m, i) => { m.visible = i === n; }); const L = this.cascas.length; this.cascas.forEach((c, i) => { c.visible = casca === L || (casca > 0 && i % 2 === 1); }); }
}

export class Bicho {
  constructor(F, esp, x, z, bando) { const E = ESPECIE[esp]; Object.assign(this, { F, esp, E, bando, kind: esp, x0: x, z0: z, vis: null, dist: 999 }); this.pos = new THREE.Vector3(); this.passo = F.ritmo(esp); this.rad = E.larg; this.max = E.hp; this.nascer(x, z); }
  nascer(x, z) { this.pos.set(x, soloAt(x, z), z); Object.assign(this, { hp: this.max, alive: true, estado: 'pasta', yaw: R() * 6.28, v: 0, vq: 0, rumo: null, ate: this.F.t + R() * 6, clip: 'parado', ini: 0, cd: 0, flechas: 0, alvo: null, pilhado: false, sumiu: false, furia: false, carga: false, seteQ: 1, inclina: 0 }); this.tall = (this.F.modelos[this.esp].asset.extras.altura) * (this.esp === 'cervo' ? 0.7 : 1); }
  get x() { return this.pos.x; } get z() { return this.pos.z; } get y() { return this.pos.y; } get vivo() { return this.alive; } get hostil() { return this.alive && this.estado === 'ataca' && this.alvo === this.F.G.pl; }
  local(p) { const dx = p.x - this.pos.x, dz = p.z - this.pos.z, s = Math.sin(this.yaw), c = Math.cos(this.yaw); return [dx * s + dz * c, dx * c - dz * s]; }
  atinge(p) { const [f, l] = this.local(p), h = p.y - this.pos.y, E = this.E; return Math.abs(l) < E.larg && f > -E.comp && f < E.comp * 1.25 && h > E.altura[0] - 0.1 && h < E.altura[1] + (f > E.comp * 0.5 ? E.peito * 0.6 : 0.05); }
  cabeca(p) { return this.local(p)[0] > this.E.comp * 0.62; }
  stagger(s) { this.estado = 'tonto'; this.ate = this.F.t + s; this.clip = 'dano'; this.v = 0; }
  hurt(d, pesado, dono) {
    const { F, E } = this, G = F.G; if (!this.alive) return; this.hp -= d; G.fx.blood(this.pos.x, this.pos.y + E.peito, this.pos.z); if (dono === 'eu') { this.flechas += R() < 0.6 ? 1 : 0; } if (!dono || dono === 'eu') G.hud.pop(this.pos, Math.round(d), pesado ? 'big' : '', this.tall); F.som(this, 0.8);
    if (this.hp <= 0) { this.alive = false; this.hp = 0; this.estado = 'morto'; this.clip = 'morre'; this.fimT = F.t; this.por = dono || 'eu'; this.v *= 0.4; for (const o of this.bando) if (o !== this && o.alive) o.assustar(this.pos, true); F.morreu(this); return; }
    const autor = dono && dono !== 'eu' ? dono : G.pl; if (E.bravo && !(this.esp === 'lobo' && this.bando.filter((o) => o.alive).length < 2 && this.hp < this.max * 0.5)) { for (const o of this.bando) if (o.alive && dist(o, this) < 30) o.atacar(autor); } else for (const o of this.bando) if (o.alive) o.assustar(autor.pos || autor, true);
    if (E.bravo && !this.furia && this.hp < this.max * (this.esp === 'urso' ? 0.5 : 0.35)) { this.furia = true; this.ate = F.t + 30; F.som(this, 1.4); if (this.dist < 25) { G.shake(0.25); G.hud.pop(this.pos, 'Enfurecido!', 'parry', this.tall); } }
    if (this.estado !== 'ataca') return; if (pesado && !this.furia && this.esp !== 'urso' && R() < (this.esp === 'javali' ? 0.4 : 0.7)) { this.estado = 'tonto'; this.ate = F.t + 0.45; this.clip = 'dano'; }
  }
  atacar(alvo) { if (!this.alive || this.estado === 'ataca') return; this.estado = 'ataca'; this.alvo = alvo; this.ate = this.F.t + 26; this.golpe = 0; this.cd = this.F.t + 0.4 + R() * 0.8; this.F.som(this, 1); }
  assustar(de, longe) { if (!this.alive || this.estado === 'foge' || (this.E.bravo && this.estado === 'ataca')) return; const t = this.F.t; this.estado = 'foge'; this.de = { x: de.x, z: de.z }; this.ate = t + (longe ? 8 : 5) + R() * 4; this.curva = 0; if (this.esp === 'cervo' || this.esp === 'corca') this.F.som(this, 0.6); }
  livre(a, d = 9) { const x = this.pos.x + Math.sin(a) * d, z = this.pos.z + Math.cos(a) * d, h = soloAt(x, z); return h > 1.3 && Math.abs(h - this.pos.y) < d * 0.95; }
  desviar(a) { for (const o of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) if (this.livre(a + o)) return a + o; return a; }
  pensar() { // algumas vezes por segundo
    const { F, E } = this, t = F.t, G = F.G, pl = G.pl, d = this.dist = dist(this, pl.pos), noite = F.noite; if (!this.alive) return;
    const vp = Math.hypot(pl.v.x, pl.v.z), anda = pl.state !== 'bordo' && !pl.dead && G.mode === 'play', costas = Math.abs(ang(Math.atan2(pl.pos.x - this.pos.x, pl.pos.z - this.pos.z) - this.yaw)) > 1.9, nota = E.medo * (vp > 6.5 ? 1.35 : vp > 3 ? 0.95 : vp > 0.4 ? 0.6 : 0.4) * (costas ? 0.6 : 1); let perigo = anda && d < nota ? pl.pos : null;
    if (this.estado === 'tonto') { if (t > this.ate) this.estado = this.alvo ? 'ataca' : 'pasta'; return; }
    if (this.estado === 'ataca') { const a = this.alvo, p = a?.pos || a; if (!a || a.dead || a.alive === false || a.fase === 'caido' || t > this.ate || dist(this, p) > 42 || (a === pl && !anda)) { this.estado = 'pasta'; this.alvo = null; this.ate = t + 2; this.rumo = null; } return; }
    if (this.estado === 'foge') { const q = perigo || this.de; if (perigo) this.de = { x: perigo.x, z: perigo.z }; this.rumo = this.desviar(Math.atan2(this.pos.x - q.x, this.pos.z - q.z) + Math.sin(t * 0.9 + this.x0) * 0.5); if (t > this.ate && !(perigo && d < E.medo * 1.2)) { this.estado = 'pasta'; this.ate = t + 1; this.rumo = null; this.x0 += (this.pos.x - this.x0) * 0.4; this.z0 += (this.pos.z - this.z0) * 0.4; } return; }
    if (E.bravo && anda) { const alcance = this.esp === 'lobo' ? E.bravo * (noite ? 1.6 : 0.75) : E.bravo; if (d < alcance && (this.esp !== 'lobo' || this.bando.filter((o) => o.alive).length > 1)) { if (this.esp === 'urso' && !this.avisou && d > 5) { this.avisou = t; this.estado = 'alerta'; this.clip = 'uiva'; this.ate = t + 1.7; F.som(this, 1); return; } for (const o of this.bando) if (dist(o, this) < 24) o.atacar(pl); return; } if (this.avisou && t - this.avisou > 20) this.avisou = 0; if (this.esp !== 'lobo') perigo = null; }
    const homem = F.homens.find((n) => dist(n, this) < (E.bravo ? 8 : 9)); if (!perigo && homem) { if (E.bravo && this.esp !== 'lobo') return this.atacar(homem); if (this.esp === 'lobo' && noite) return this.atacar(homem); perigo = homem; }
    if (perigo && (!E.bravo || this.esp === 'lobo')) { if (d > nota * 0.62 && this.estado !== 'alerta' && vp < 6 && perigo === pl.pos) { this.estado = 'alerta'; this.clip = 'alerta'; this.ate = t + 1.1 + R() * 1.4; this.de = pl.pos; for (const o of this.bando) if (o !== this && o.estado === 'pasta' && dist(o, this) < 16) { o.estado = 'alerta'; o.clip = 'alerta'; o.ate = t + 1 + R(); o.de = pl.pos; } } else if (this.estado !== 'alerta' || t > this.ate || d < nota * 0.6) for (const o of this.bando) if (o.alive && dist(o, this) < 26) o.assustar(perigo); return; }
    if (this.estado === 'cacando') { const a = this.alvo; if (!a?.alive || t > this.ate || dist(a, this) > 45) { this.estado = 'pasta'; this.alvo = null; this.ate = t; } return; }
    if (E.cacador && d > 14 && t > (this.fome ||= t + rr(20, 90))) { this.fome = t + rr(70, 160); const a = F.perto(this, 34, (o) => o.alive && E.cacador.includes(o.esp)); if (a) { for (const o of this.bando) if (o.alive && dist(o, this) < 20) { o.estado = 'cacando'; o.alvo = a; o.ate = t + 13; } return; } }
    if (this.esp === 'lobo' && noite && this.bando[0] === this && t > (this.uivo ||= t + rr(5, 40))) { this.uivo = t + rr(45, 90); this.estado = 'alerta'; this.clip = 'uiva'; this.ate = t + 3; G.audio.uivo(Math.max(0, 1 - d / 160) ** 1.5); return; }
    if (t > this.ate) { // próximo afazer: pastar, andar um pouco, voltar ao bando, deitar
      this.estado = 'pasta'; const L = this.bando.find((o) => o.alive), longe = L && L !== this && dist(L, this) > 9, x = R(), fora = Math.hypot(this.pos.x - this.x0, this.pos.z - this.z0) > 38;
      if (longe || fora || x < 0.45) { const a = longe ? Math.atan2(L.pos.x - this.pos.x, L.pos.z - this.pos.z) : fora ? Math.atan2(this.x0 - this.pos.x, this.z0 - this.pos.z) : this.yaw + rr(-1.3, 1.3); this.rumo = this.desviar(a + rr(-0.3, 0.3)); this.trote = longe && R() < 0.6; this.ate = t + rr(3, 8); } else { this.rumo = null; this.clip = noite && x > 0.72 && this.dist > 30 ? 'deita' : x < 0.8 && !['lobo', 'raposa'].includes(this.esp) ? 'come' : x < 0.9 ? 'parado' : 'alerta'; this.ate = t + (this.clip === 'deita' ? rr(20, 50) : rr(4, 11)); }
    }
  }
  mover(dt) {
    const { F, E, pos } = this, t = F.t; let v = 0, vira = 3; if (!this.alive) { this.v *= Math.exp(-dt * 4); if (t - this.fimT > (this.pilhado ? 2.5 : 140)) pos.y -= dt * 0.25; if (t - this.fimT > (this.pilhado ? 6 : 145)) this.sumiu = true; if (this.v < 0.1) return; }
    else if (this.estado === 'foge') { v = E.corre * (this.hp < this.max * 0.3 ? 0.66 : 1); vira = 4.5; if (this.esp === 'lebre') this.rumo += Math.sin(t * 5 + this.x0) * dt * 3; }
    else if (this.estado === 'ataca' || this.estado === 'cacando') {
      const a = this.alvo, p = a.pos || a, d = dist(this, p), al = E.comp + 0.62, bicho = a instanceof Bicho; vira = 6; const para = Math.atan2(p.x - pos.x, p.z - pos.z);
      if (this.golpe) { this.rumo = t < this.golpe ? para : this.yaw; v = t < this.golpe ? 2.5 : 0; if (t > this.golpe && !this.bateu) { this.bateu = true; if (d < al + 0.6 && Math.abs(ang(para - this.yaw)) < 0.9) { if (bicho) a.hurt(E.dano || 30, false, this); else if (a === F.G.pl) { if (Math.abs(a.pos.y - pos.y) < 1.4 && !muro(pos, a.pos)) a.hurt(E.dano * (this.furia ? 1.25 : 1) * (this.carga ? 1.3 : 1), this, E.dano > 20 || this.carga); } else F.G.vila?.mordida?.(a, this); } } if (t > this.golpeFim) { this.golpe = 0; this.cd = t + rr(0.8, 1.9) * (this.furia ? 0.5 : 0.85); this.carga = false; this.lado = R() < 0.5 ? 1 : -1; } }
      else if (d < al + 0.35 && t > this.cd && Math.abs(ang(para - this.yaw)) < 0.7) { this.carga = this.esp !== 'lobo' && this.v > E.corre * 0.6; this.golpe = t + 0.34; this.golpeFim = t + 0.85; this.bateu = false; this.clip = 'ataca'; F.som(this, 0.7); }
      else if (d < 4.6 && t < this.cd && !bicho) { this.rumo = para + (this.lado || 1) * (d < 2.6 ? 2 : 1.45); v = this.esp === 'lobo' ? 4.2 : this.furia ? 3 : 1.6; } else { const q = d > al + 1 ? contorno(this, p, this.rad + 0.2, dt) : p, r = q === p ? para : Math.atan2(q.x - pos.x, q.z - pos.z); this.rumo = this.livre(r, 4) ? r : this.desviar(r); v = E.corre * (d < 3 ? 0.55 : bicho ? 0.96 : this.furia ? 1 : 0.9); }
    } else if (this.estado === 'pasta' && this.rumo !== null) v = this.trote ? this.passo.trota : this.passo.anda * 1.05; else if (this.estado === 'alerta' && this.de) { this.yaw += ang(Math.atan2(this.de.x - pos.x, this.de.z - pos.z) - this.yaw) * Math.min(1, dt * 2) * 0.6; }
    this.v += (v - this.v) * (1 - Math.exp(-dt * (v > this.v ? 3 : 5))); const av = this.yaw; if (this.rumo !== null && this.alive) this.yaw += Math.max(-vira * dt, Math.min(vira * dt, ang(this.rumo - this.yaw)));
    if (this.v > 0.05) { const px = pos.x, pz = pos.z; pos.x += Math.sin(this.yaw) * this.v * dt; pos.z += Math.cos(this.yaw) * this.v * dt; if (this.dist < 170) { collide(pos, this.rad); if (this.dist < 9) { const pl = F.G.pl.pos, k = Math.max(-0.6, Math.min(0.6, (pl.x - pos.x) * Math.sin(this.yaw) + (pl.z - pos.z) * Math.cos(this.yaw))) * E.comp, ex = pos.x + Math.sin(this.yaw) * k - pl.x, ez = pos.z + Math.cos(this.yaw) * k - pl.z, q = Math.hypot(ex, ez), m = this.rad + 0.62; if (q < m && q > 1e-3 && F.G.pl.state !== 'bordo') { pos.x += ex / q * (m - q); pos.z += ez / q * (m - q); } } for (const o of this.bando) if (o !== this && o.alive) { const ex = pos.x - o.pos.x, ez = pos.z - o.pos.z, q = ex * ex + ez * ez, m = this.rad + o.rad + 0.5; if (q < m * m && q > 1e-4) { const k = dt * 2 / Math.sqrt(q); pos.x += ex * k; pos.z += ez * k; } } if (Math.hypot(pos.x - px, pos.z - pz) < this.v * dt * 0.35 && this.rumo !== null && this.estado !== 'ataca') this.rumo += (this.x0 > pos.x ? 1 : -1) * dt * 6; } if (soloAt(pos.x, pos.z) < 0.5) { pos.x = px; pos.z = pz; this.rumo = this.desviar(this.yaw + 1.6); this.v *= 0.5; } }
    if (this.alive || this.v > 0.1) pos.y += (soloAt(pos.x, pos.z) - pos.y) * Math.min(1, dt * 14); this.giro = ang(this.yaw - av) / Math.max(dt, 1e-3);
  }
  desenhar(dt, d) {
    const V = this.vis, P = this.passo; V.o.position.copy(this.pos); const s = Math.sin(this.yaw), c = Math.cos(this.yaw), k = this.E.comp, alvo = this.alive || !this.pilhado ? Math.atan2(soloAt(this.pos.x + s * k, this.pos.z + c * k) - soloAt(this.pos.x - s * k, this.pos.z - c * k), 2 * k) : this.inclina; this.inclina += (alvo - this.inclina) * Math.min(1, dt * 8); V.o.rotation.set(-this.inclina * 0.85, this.yaw, Math.max(-0.22, Math.min(0.22, -(this.giro || 0) * this.v * 0.012)), 'YXZ');
    let c1 = this.clip, vel = 1; const v = this.v; if (!this.alive) c1 = 'morre'; else if (this.golpe && c1 === 'ataca') vel = 1.1; else if (v > 0.12 && !(this.estado === 'tonto')) { c1 = v < P.anda * 1.7 ? 'anda' : v < P.trota * 1.6 ? 'trota' : 'corre'; vel = Math.max(0.5, v / P[c1]); if (c1 === 'corre') vel = Math.min(vel, 1.7); } else if (['pasta', 'ataca', 'cacando'].includes(this.estado) && ['ataca', 'dano', 'uiva'].includes(c1)) c1 = 'parado'; if (this.estado === 'ataca' && v <= 0.12 && !this.golpe) c1 = 'alerta';
    if (c1 === 'morre' && V.cur !== 'morre' && this.F.t - this.fimT > 1.5) { V.tocar('morre', 1); V.mx.update(5); } V.tocar(c1, vel); const n = d < 24 ? 0 : d < 52 ? 1 : 2; V.nivel(n, d); V.resto += dt; if (n === 2 && (this.F.quadro + (this.x0 | 0)) % 2) return; V.mx.update(V.resto); V.resto = 0;
  }
}

export class Fauna {
  constructor(G, touch) { Object.assign(this, { G, lista: [], t: 0, modelos: {}, pelos: {}, pool: new Map(), quadro: 0, homens: [], nCascas: touch ? 4 : 6, noite: false }); }
  async carregar() { const L = new GLTFLoader(); await Promise.all(Object.keys(ESPECIE).map(async (k) => { this.modelos[k] = await L.loadAsync(`fauna/${k}.glb`); })); this.povoar(); return this; }
  ritmo(e) { const x = this.modelos[e].asset.extras, a = 2 * x.passo.A / (0.64 * x.passo.T), c = 2 * x.galope.A / (0.32 * x.galope.T); return { anda: a, trota: Math.sqrt(a * c), corre: c }; }
  povoar() {
    for (const I of ILHAS) for (const G of VIDA[I.id]) { let x, z, k = 0; const S = [I.vila, ...(I.planos || [])]; do { x = I.x + rr(-165, 165); z = I.z + rr(-165, 165); k++; } while (k < 500 && (soloAt(x, z) < 2.6 || soloAt(x, z) > (I.id === 'vetrheim' ? 34 : 26) || slopeAt(x, z) > 0.45 || dirtAt(x, z) > 0.3 || (I.id === 'hrafnvik' && z > 60) || S.some((s) => Math.hypot(x - I.x - s.x, z - I.z - s.z) < 42) || this.lista.some((b) => ['lobo', 'urso'].includes(b.esp) !== ['lobo', 'urso'].includes(G[0]) && Math.hypot(b.x0 - x, b.z0 - z) < 30))); const bando = []; for (let i = 0; i < G.length; i += 2) for (let n = 0; n < G[i + 1]; n++) { const b = new Bicho(this, G[i], x + rr(-4, 4), z + rr(-4, 4), bando); b.branco = I.id === 'vetrheim' && !!BRANCO[G[i]]; b.ilha = I.id; b.cx = x; b.cz = z; bando.push(b); this.lista.push(b); } }
  }
  perto(b, r, f) { let m = null, md = r; for (const o of this.lista) { const d = dist(o, b); if (d < md && f(o)) { md = d; m = o; } } return m; }
  som(b, g) { const d = dist(b, this.G.pl.pos); if (d < 60) this.G.audio.bicho(b.esp, g / (1 + d * d * 0.006)); }
  hostis() { return this.lista.filter((b) => b.hostil && b.dist < 45).concat(this.G.oceano?.hostis() || []); }
  morreu(b) { this.G.mundo?.cacou?.(b); }
  golpe(pl, c) { let n = 0; for (const b of this.lista) { if (!b.alive || b.dist > 9) continue; const E = b.E, s = Math.sin(b.yaw), k = Math.cos(b.yaw), l = Math.max(-1, Math.min(1, ((pl.pos.x - b.pos.x) * s + (pl.pos.z - b.pos.z) * k) / E.comp)) * E.comp * 0.8, dx = b.pos.x + s * l - pl.pos.x, dz = b.pos.z + k * l - pl.pos.z, d = Math.hypot(dx, dz) - E.larg * 0.7; /* o ponto do corpo mais perto de você */ if ((d < 1.9 + (pl.ars?.alc || 0) + (c.alc || 0) && (d < 0.4 || Math.abs(ang(Math.atan2(dx, dz) - pl.yaw)) < (c.arco || 1.1)) || c.area && d < c.area) && Math.abs(b.pos.y - pl.pos.y) < 1.8 && !muro(pl.pos, b.pos)) { b.hurt(pl.dmg * (pl.fio > 0 ? 1.15 : 1) * c.dmg, pl.combo === 2); n++; } } return n; }
  corpo(p) { let m = null, md = 2.1; for (const b of this.lista) if (!b.alive && !b.pilhado && b.dist < 6) { const d = dist(b, p); if (d < md) { md = d; m = b; } } return m; }
  atualizar(dt, camera) {
    this.t += dt; this.quadro++; const c = camera.position, G = this.G; this.noite = (G.hora || 0) > 2.3; this.homens = (G.vila?.npcs || []).filter((n) => n.cacador && n.fase !== 'caido'); let i = 0;
    for (const b of this.lista) {
      i++; const d = Math.hypot(b.pos.x - c.x, b.pos.z - c.z); if (d > 430) { if (b.vis) this.guardar(b); continue; } if (b.sumiu) { if (b.vis) this.guardar(b); if (this.t - b.fimT > 260 && d > 110) { b.x0 = b.cx + rr(-15, 15); b.z0 = b.cz + rr(-15, 15); if (soloAt(b.x0, b.z0) > 1.5) b.nascer(b.x0, b.z0); } continue; }
      if ((this.quadro + i) % (d < 60 ? 9 : 24) === 0) b.pensar(); if (d < 170) b.mover(dt); else if ((this.quadro + i) % 8 === 0) b.mover(Math.min(0.2, dt * 8));
      if (d < 150 && !b.vis) { const k = b.esp + (b.branco ? 'B' : ''); b.vis = this.pool.get(k)?.pop() || new Visual(this, b.esp, b.branco); b.vis.cur = null; b.vis.mx.stopAllAction(); G.scene.add(b.vis.o); } else if (d > 165 && b.vis) this.guardar(b); if (b.vis) b.desenhar(dt, Math.hypot(d, b.pos.y - c.y));
    }
  }
  guardar(b) { const k = b.esp + (b.branco ? 'B' : ''); b.vis.o.removeFromParent(); (this.pool.get(k) || this.pool.set(k, []).get(k)).push(b.vis); b.vis = null; }
}
