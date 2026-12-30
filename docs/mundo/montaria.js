// Cavalos: o visual (fauna/cavalo.glb), os que pastam no haras de cada reino, o cavalo do jogador, a cavalgada, o assobio e a compra.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as clonar } from 'three/addons/utils/SkeletonUtils.js';
import { soloAt, heightAt, slopeAt, collide, blocked, clamp, lerp } from '../world.js';
import { walk } from '../actors.js'; import { contorno, aberto } from './rodeio.js';
import { materialPelo } from './pelo.js'; import { CERCO } from '../cenario/haras.js';
const R = Math.random, rr = (a, b) => a + R() * (b - a), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), ang = (d) => Math.atan2(Math.sin(d), Math.cos(d)), PI = Math.PI;
export const RACAS = [
  { nome: 'Brasa', cor: 'baio', desc: 'Baio de crina preta. Manso e firme na lama', ouro: 180, v: 1 },
  { nome: 'Corvo', cor: 'negro', desc: 'Negro como a asa de Huginn. O mais veloz', ouro: 300, v: 1.1 },
  { nome: 'Neblina', cor: 'tordilho', desc: 'Tordilho do norte. Cansa menos no galope', ouro: 240, v: 1.02, folego: 0.6 },
  { nome: 'Aurora', cor: 'dourado', desc: 'Dourada de crina clara. Digna de um rei', ouro: 340, v: 1.06, folego: 0.8 },
];
const UMA = new Set(['ataca', 'uiva', 'dano', 'morre', 'deita']), SELA = new THREE.Vector3(0, 0.345, 0.11), QUADRIL = 0.83, w0 = new THREE.Vector3();

export class Cavalo { // um cavalo na cena: corpo, arreio e passo
  constructor(M, cor, sela) {
    this.M = M; const g = M.modelo; this.o = clonar(g.scene); this.o.rotation.order = 'YXZ'; this.nv = [0, 1, 2].map((i) => this.o.getObjectByName('nivel' + i)); this.ar = [0, 1].map((i) => this.o.getObjectByName('arreio' + i)); const h = g.asset.extras.altura;
    for (const m of [...this.nv, ...this.ar]) { m.material = M.pelo; m.receiveShadow = true; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, h * 0.45, 0), h * 1.25); m.visible = false; } for (const m of [this.nv[0], this.nv[1], this.ar[0], this.ar[1]]) m.castShadow = true;
    this.lombo = this.o.getObjectByName('lombo'); this.mx = new THREE.AnimationMixer(this.o); this.a = {}; for (const c of g.animations) this.a[c.name] = this.mx.clipAction(c); this.n = -1; this.pos = this.o.position; Object.assign(this, { yaw: 0, v: 0, vy: 0, noAr: false, inc: 0, giro: 0, clip: 'parado', passo: 0, sela: !!sela, resto: 0, d: 0 }); this.pintar(cor); M.G.scene.add(this.o);
  }
  pintar(c) { if (c === this.cor) return; this.cor = c; this.nv.forEach((m, i) => { m.geometry = this.M.couro(i, c); }); }
  tocar(c, vel = 1) { const a = this.a[c]; if (!a) return; if (this.cur === c) { a.timeScale = vel; return; } const p = this.a[this.cur], una = UMA.has(c); a.reset(); a.setLoop(una ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = una; a.timeScale = vel; a.setEffectiveWeight(1).play(); if (p) p.crossFadeTo(a, 0.22, false); this.cur = c; }
  quadro(dt, cam) { // inclina no terreno, escolhe o passo e o nível de detalhe
    const P = this.M.passo, d = this.d = Math.hypot(this.pos.x - cam.x, this.pos.y - cam.y, this.pos.z - cam.z); this.o.visible = d < 190; if (!this.o.visible) return; const s = Math.sin(this.yaw), c = Math.cos(this.yaw), alvo = this.noAr ? clamp(this.vy * 0.05, -0.3, 0.3) : Math.atan2(heightAt(this.pos.x + s * 0.7, this.pos.z + c * 0.7) - heightAt(this.pos.x - s * 0.7, this.pos.z - c * 0.7), 1.4);
    this.inc += (clamp(alvo, -0.6, 0.6) - this.inc) * Math.min(1, dt * 9); this.o.rotation.set(-this.inc * 0.85, this.yaw, clamp(-this.giro * this.v * 0.012, -0.16, 0.16)); const v = Math.abs(this.v); let q = this.clip, vel = 1; if (this.noAr) { q = 'corre'; vel = 0.35; } else if (v > 0.15) { q = v < P.anda * 1.6 ? 'anda' : v < 8.1 ? 'trota' : 'corre'; vel = clamp(v / P[q], 0.5, 1.6); } this.tocar(q, vel);
    const n = d < 22 ? 0 : d < 50 ? 1 : 2; if (n !== this.n || this.sela !== this.sn) { this.n = n; this.sn = this.sela; this.nv.forEach((m, i) => { m.visible = i === n; }); this.ar.forEach((m, i) => { m.visible = this.sela && i === Math.min(1, n); }); }
    this.resto += dt; if (n === 2 && (this.M.q + (this.cor | 0)) % 2) return; this.mx.update(this.resto); this.resto = 0;
    if (v > 1 && !this.noAr && d < 40) { this.passo += v * dt; const L = v > 9 ? 1.75 : v > 3.5 ? 1.25 : 0.85; if (this.passo > L) { this.passo = 0; this.M.casco(this, v, d); } }
  }
  assento(em) { this.o.updateMatrixWorld(true); em.copy(SELA); this.lombo.localToWorld(em); em.y -= QUADRIL; return em; }
  sumir() { this.o.removeFromParent(); this.mx.stopAllAction(); }
}

export class Montaria {
  constructor(G, M) { Object.assign(this, { G, M, q: 0, meu: null, modo: null, pasto: new Map(), geos: new Map(), aluguel: null, chamouT: -99, bateu: new Map() }); G.montaria = this; }
  async carregar() { this.modelo = await new GLTFLoader().loadAsync('fauna/cavalo.glb'); const x = this.modelo.asset.extras, a = 2 * x.passo.A / (0.64 * x.passo.T), c = 2 * x.galope.A / (0.32 * x.galope.T); this.passo = { anda: a, trota: Math.sqrt(a * c), corre: c }; this.pelo = materialPelo({ fio: 1.1 / x.altura, curto: true }); this.nivs = [0, 1, 2].map((i) => this.modelo.scene.getObjectByName('nivel' + i).geometry); }
  couro(i, c) { const k = i + ':' + c; if (!this.geos.has(k)) { const g = this.nivs[i], n = new THREE.BufferGeometry(); n.setIndex(g.index); for (const a in g.attributes) if (!a.startsWith('_cor')) n.setAttribute(a, g.attributes[a]); if (c) n.setAttribute('color', g.attributes['_cor' + c]); this.geos.set(k, n); } return this.geos.get(k); }
  get b() { const b = this.M.bolsa; b.cavalos ||= []; b.cavalo ??= -1; return b; }
  get ativo() { if (this.aluguel && this.aluguel.ate > this.G.time) return this.aluguel.cor; const b = this.b; return b.cavalos.includes(b.cavalo) ? b.cavalo : -1; }
  recomecar() { this.aluguel = null; this.modo = null; this.meu?.sumir(); this.meu = null; if (this.G.pl.state === 'monta') this.G.pl.state = 'move'; }
  // ---------- som ----------
  casco(c, v, d) { const { G } = this, g = 1 / (1 + d * d * 0.004), y = c.pos.y, a = G.audio; if (heightAt(c.pos.x, c.pos.z) < 0.05) { G.fx.splash(c.pos.x, 0.05, c.pos.z); a.step(1.6 * g, true); return; } a.step((v > 9 ? 2.1 : 1.3) * g); a.tone(v > 9 ? 96 : 120, 52, 0.07, 0.2 * g); a.tone(110, 56, 0.06, 0.15 * g, 'sine', v > 9 ? 0.07 : 0.14); if (v > 8 && d < 30) G.fx.dust(c.pos.x - Math.sin(c.yaw) * 0.8, y, c.pos.z - Math.cos(c.yaw) * 0.8, 3); }
  relincho(c) { const d = dist(c.pos, this.G.pl.pos); if (d > 70) return; const g = 1 / (1 + d * d * 0.004), a = this.G.audio; a.tone(620, 980, 0.18, 0.1 * g, 'sawtooth'); for (let k = 0; k < 6; k++) a.tone(980 - k * 85, 820 - k * 85, 0.1, 0.09 * g * (1 - k * 0.1), 'sawtooth', 0.16 + k * 0.1); a.noise(1400, 500, 0.5, 0.1 * g, 'bandpass', 0.8, 0.75); }
  assobio() { const a = this.G.audio; a.tone(1500, 2350, 0.22, 0.12, 'sine'); a.tone(2350, 1650, 0.3, 0.12, 'sine', 0.24); }

  // ---------- chamar, montar e descer ----------
  tecla() { const { G } = this, pl = G.pl; if (pl.state === 'monta') return this.descer(); if (pl.dead || G.alem || pl.state !== 'move' || !this.modelo) return; const c = this.ativo; if (c < 0) { const r = this.haras(); G.hud.toast('Você não tem cavalo', r ? `O haras de ${r.nome} vende e aluga. Fica perto da estrada, fora da cerca` : 'Compre um no haras de qualquer reino', 4); return; } if (this.M.noMar() || soloAt(pl.pos.x, pl.pos.z) < 0.4) { G.hud.nota('Aqui o cavalo não chega', false); return; }
    if (this.meu && dist(this.meu.pos, pl.pos) < 3) return this.montar(); if (G.time - this.chamouT < 1.5) return; this.chamouT = G.time; pl.gesto?.('acena', pl.yaw); this.assobio(); this.surgir(c, dist(this.meu?.pos || { x: 1e5, z: 0 }, pl.pos) > 55); this.modo = 'vem'; this.vemT = G.time; this.preguica = 0; }
  surgir(cor, longe, vezes = 0) { // vezes: quantas vezes ele empacou no caminho; a cada uma surge mais perto
    if (!this.meu) this.meu = new Cavalo(this, cor, true); const c = this.meu; c.pintar(cor); if (!longe) return; const p = this.G.pl.pos, a0 = this.G.cam.yaw + vezes * 2.1, f = 1 / (1 + vezes); for (let i = 0; i < (vezes > 2 ? 0 : 180); i++) { const k = i % 60, a = a0 + (k % 2 ? 1 : -1) * k * 0.05, d = i < 120 ? 30 - (k % 5) * 4 - (i > 59 ? 5 : 0) : 30 - (k % 5) * 4, x = p.x + Math.sin(a) * d * f, z = p.z + Math.cos(a) * d * f; if (soloAt(x, z) < 0.6 || slopeAt(x, z) > 0.7 || blocked(x, heightAt(x, z) + 1, z) || i < 120 && !aberto({ x, z }, p, 0.7)) continue; /* de preferência na mesma rua, com o caminho livre até você */ c.rota = null; c.pos.set(x, heightAt(x, z), z); c.yaw = Math.atan2(p.x - x, p.z - z); c.v = 4; return; } c.pos.set(p.x - Math.sin(this.G.pl.yaw) * 3, p.y, p.z - Math.cos(this.G.pl.yaw) * 3); }
  asks() {
    const { G } = this, pl = G.pl; if (!this.modelo) return null; if (pl.state === 'monta') return this.meu.v < 0.3 && this.sobe >= 1 && !G.touch ? { t: 'Descer do cavalo', f: () => this.descer() } : null; if (pl.state !== 'move' || !this.meu || this.modo === 'montado' || dist(this.meu.pos, pl.pos) > 2.3 || G.vila?.foco || G.vila?.papo) return null; return { t: `Montar ${RACAS[this.meu.cor].nome}`, f: () => this.montar() };
  }
  montar() { const { G } = this, pl = G.pl, c = this.meu; if (!c || pl.state !== 'move') return; pl.guardarArco?.(); G.vila?.fecharPapo?.(); pl.state = 'monta'; pl.v.set(0, 0, 0); pl.ground = true; pl.molhado = false; pl.alertaT = 0; this.modo = 'montado'; this.sobe = 0; this.de = pl.pos.clone(); this.golpeT = 0; c.v = 0; c.clip = 'parado'; pl.an.play('G_Cavalga', { fade: 0.3 }); G.audio.noise(500, 180, 0.25, 0.3, 'lowpass'); G.audio.madeira(0.12); if (!G.save.dicaCavalo) { G.save.dicaCavalo = 1; G.hud.toast(RACAS[c.cor].nome, G.touch ? 'Leve o círculo até a borda para galopar. O botão Cavalo desce e chama de volta' : 'Shift galopa, Espaço salta, E desce. H assobia e ele vem', 6); } }
  descer() { const { G } = this, pl = G.pl, c = this.meu; if (pl.state !== 'monta') return; if (c.v > 5 || c.noAr) { G.hud.nota('Diminua o passo para descer', false); this.freia = G.time + 0.9; return; } let m = null; for (const [l, f] of [[1, 0], [-1, 0], [0, -1.7], [1.2, 0.9], [-1.2, 0.9], [0, 1.9]]) { const x = c.pos.x + Math.cos(c.yaw) * l * 1.05 + Math.sin(c.yaw) * f, z = c.pos.z - Math.sin(c.yaw) * l * 1.05 + Math.cos(c.yaw) * f, h = heightAt(x, z); if (Math.abs(h - c.pos.y) < 0.9 && h > -0.5 && !blocked(x, h + 1, z)) { m = { x, z }; break; } } m ||= { x: c.pos.x, z: c.pos.z }; const yaw = c.yaw; pl.place(m.x, m.z); pl.yaw = yaw; c.v = 0; this.modo = 'livre'; this.ate = 0; G.audio.step(1.4); }
  soltar() { if (this.modo === 'montado') { this.modo = 'livre'; this.ate = 0; } } // caiu, foi levado ou morreu

  // ---------- na sela (chamado por Player.update) ----------
  cavalgar(pl, dt, I) {
    const { G } = this, c = this.meu; if (!c) { pl.state = 'move'; return; } const play = G.mode === 'play', mv = play && I.moving, Q = RACAS[c.cor], v = c.v; this.sobe = Math.min(1, this.sobe + dt * 2.6);
    const freia = this.freia > G.time, dif = mv ? ang(I.dir - c.yaw) : 0, quer = mv && I.sprint && !pl.tired && pl.st > 0, raso = heightAt(c.pos.x, c.pos.z) < -0.12; let alvo = this.sobe < 1 || !mv || freia ? 0 : quer ? 13.2 * Q.v : I.mag < 0.7 ? 2.3 : 6.4 * Q.v; if (raso) alvo = Math.min(alvo, 3.2); alvo *= clamp(1.25 - Math.abs(dif) * 0.42, 0.22, 1); const sobeM = c.inc > 0.25 ? 1 - Math.min(0.5, (c.inc - 0.25) * 1.3) : 1; alvo *= sobeM;
    c.v += clamp(alvo - v, -dt * (mv ? 11 : freia ? 14 : 8), dt * (v < 6 ? 7 : 4.6)); if (c.v < 0.05) c.v = 0; const gal = c.v > 8.2; G.sprinting = gal; if (gal) { pl.st -= dt * 5.5 * (Q.folego || 1); pl.stWait = 0.7; if (pl.st <= 1) { pl.st = 0; pl.tired = true; } } else if (pl.stWait <= 0) pl.st = Math.min(pl.maxSt, pl.st + dt * 22); if (pl.st > 30) pl.tired = false;
    const g0 = c.yaw, vir = lerp(3.4, 1.75, clamp(c.v / 13)) * dt * (mv && this.sobe >= 1 ? 1 : 0); c.yaw += clamp(dif * Math.min(1, dt * 7), -vir, vir); c.giro += ((c.yaw - g0) / Math.max(dt, 1e-3) - c.giro) * Math.min(1, dt * 8);
    if (play && I.take('jump') && !c.noAr && this.sobe >= 1 && pl.spend(12)) { c.vy = 6.4 + Math.max(0, Math.tan(c.inc) * c.v); /* morro acima, o salto acompanha a subida */ c.pos.y = Math.max(c.pos.y, heightAt(c.pos.x, c.pos.z)); c.noAr = true; G.audio.whoosh(); } I.take('dodge'); if (play && c.v >= 0.3 && I.take('use')) this.descer(); if (pl.state !== 'monta') return; this.andar(c, dt); if (gal) this.atropelar(c, pl);
    // golpe da sela, para o lado em que se olha
    this.golpeT -= dt; if (pl.buf > 0 && this.golpeT <= 0 && play && pl.spend(11)) { pl.buf = 0; this.golpeT = 0.78; this.cortou = false; pl.alertaT = 8; pl.an.play('G_CavalgaGolpe', { once: true, fade: 0.08, restart: true }); G.audio.swing(true); }
    if (this.golpeT > 0 && this.golpeT < 0.4 && !this.cortou) { this.cortou = true; const y = pl.pos.y, k = pl.combo; pl.pos.y = c.pos.y; pl.combo = 0; pl.yaw = c.yaw; pl.strike({ dmg: 1.15 + c.v * 0.05, alc: 0.75, arco: 1.75 }); pl.pos.y = y; pl.combo = k; }
    c.tocouT = G.time; pl.v.set(Math.sin(c.yaw) * c.v, 0, Math.cos(c.yaw) * c.v); pl.yaw = c.yaw; pl.ground = true; c.quadro(dt, G.motor.camera.position); this.jaFez = this.q; c.assento(w0); if (this.sobe < 1) { const k = this.sobe * this.sobe * (3 - 2 * this.sobe); pl.pos.lerpVectors(this.de, w0, k); pl.pos.y += Math.sin(k * PI) * 0.45; } else pl.pos.copy(w0);
    if (this.golpeT <= 0) pl.an.play(c.v > 8.2 ? 'G_CavalgaGalope' : c.v > 3.2 ? 'G_CavalgaTrote' : 'G_Cavalga', { fade: 0.25, speed: c.v > 8.2 ? c.a.corre.timeScale : 1 });
  }
  andar(c, dt) { // chão, água, árvores e paredes: o peito também esbarra
    const x0 = c.pos.x, z0 = c.pos.z, s = Math.sin(c.yaw), k = Math.cos(c.yaw), pas = c.v * dt, n = Math.max(1, Math.ceil(pas / 0.3)); for (let i = 0; i < n; i++) { walk(c.pos, s * pas / n, k * pas / n, 0.5, false); const f = { x: c.pos.x + s * 0.95, z: c.pos.z + k * 0.95 }, fx = f.x, fz = f.z; collide(f, 0.36); const ex = f.x - fx, ez = f.z - fz; if (ex || ez) { const X = c.pos.x + ex, Z = c.pos.z + ez; if (heightAt(X, Z) > -0.75) { c.pos.x = X; c.pos.z = Z; } } }
    const and = Math.hypot(c.pos.x - x0, c.pos.z - z0); if (c.v > 1 && and < pas * 0.45) c.v *= Math.exp(-dt * 9); const h = heightAt(c.pos.x, c.pos.z);
    if (!c.noAr && c.pos.y - h > 0.6) { c.noAr = true; c.vy = 0; } if (c.noAr) { c.vy -= 19 * dt; c.pos.y += c.vy * dt; if (c.pos.y <= h) { c.pos.y = h; c.noAr = false; if (c.vy < -4) { this.G.fx.dust(c.pos.x, h, c.pos.z, 10); this.G.audio.step(2.2); if (this.modo === 'montado') this.G.shake?.(0.12); } c.vy = 0; } } else c.pos.y += (h - c.pos.y) * (1 - Math.exp(-dt * 18));
  }
  atropelar(c, pl) { const { G } = this, x = c.pos.x + Math.sin(c.yaw) * 1.1, z = c.pos.z + Math.cos(c.yaw) * 1.1; for (const e of [...G.enemies, ...(G.fauna?.hostis() || [])]) { if (!e.alive || e.state === 'buried' || Math.hypot(e.pos.x - x, e.pos.z - z) > 1 + (e.rad || 0.4) || Math.abs(e.pos.y - c.pos.y) > 1.6 || (this.bateu.get(e) || 0) > G.time) continue; this.bateu.set(e, G.time + 1.4); if (this.bateu.size > 30) this.bateu.clear(); e.hurt(14 + c.v * 1.3, true); if (e.alive) e.stagger?.(1.1); c.v *= e.K?.chefe ? 0.3 : 0.72; G.shake?.(0.3); G.audio.hit(true); G.fx.dust(e.pos.x, e.pos.y, e.pos.z, 8); } }

  // ---------- compra ----------
  vender() {
    const { G, M } = this, b = this.b, L = []; if (this.ativo < 0) L.push({ nome: 'Alugar para um passeio', desc: 'Brasa é seu por seis minutos', ouro: -M.preco(12), f: () => { this.aluguel = { cor: 0, ate: G.time + 360 }; this.entregar(0, 'É seu por seis minutos'); } });
    RACAS.forEach((q, i) => { if (!b.cavalos.includes(i)) L.push({ nome: q.nome, desc: q.desc, ouro: -M.preco(q.ouro), f: () => { b.cavalos.push(i); b.cavalo = i; this.aluguel = null; G.lacos.feito?.('favor'); this.entregar(i, G.touch ? 'Toque em Cavalo para chamar de qualquer lugar em terra' : 'Aperte H para chamar de qualquer lugar em terra'); } }); else if (b.cavalo !== i || this.aluguel) L.push({ nome: `Trocar para ${q.nome}`, desc: `${q.desc}. Já é seu`, ouro: 0, livre: 'seu', f: () => { b.cavalo = i; this.aluguel = null; this.entregar(i, 'Está selado e pronto'); } }); }); return L;
  }
  entregar(i, txt) { const { G } = this, r = this.haras(); if (G.pl.state === 'monta') this.descer(); if (!this.meu) this.meu = new Cavalo(this, i, true); this.meu.pintar(i); const h = r?.haras; if (h) { const [x, z] = this.no(h, 5.6, 1.6); this.meu.pos.set(x, heightAt(x, z), z); this.meu.yaw = h.yaw; } this.meu.v = 0; this.modo = 'livre'; this.ate = G.time + 8; this.meu.clip = 'alerta'; this.relincho(this.meu); G.hud.toast(RACAS[i].nome, txt, 5); this.M.keep(); }
  haras() { return this.G.reinos.find((r) => r.id === this.M.casa && r.haras); }
  no(h, x, z) { const s = Math.sin(h.yaw), c = Math.cos(h.yaw); return [h.x + x * c + z * s, h.z - x * s + z * c]; }
  noMapa(ponto) { for (const r of this.G.reinos) if (r.haras) ponto(r.haras.x, r.haras.z, '#7a5a2e', 'Haras', 4); if (this.meu && this.modo === 'livre') ponto(this.meu.pos.x, this.meu.pos.z, '#d9b26a', RACAS[this.meu.cor].nome, 4); }

  // ---------- quadro ----------
  atualizar(dt, camera) {
    if (!this.modelo) return; const { G } = this, pl = G.pl, cam = camera.position, t = G.time; this.q++; if (G.mode === 'play' && G.input.take('cavalo')) this.tecla(); if (this.modo === 'montado' && pl.state !== 'monta') this.soltar();
    if (this.aluguel && this.aluguel.ate < t && this.modo !== 'montado') { this.aluguel = null; if (this.meu) { G.hud.nota('O passeio acabou. Brasa voltou para o haras', true); this.meu.sumir(); this.meu = null; this.modo = null; } }
    const c = this.meu; if (c && this.modo !== 'montado') { if (dist(c.pos, pl.pos) > 320) { c.sumir(); this.meu = null; this.modo = null; } else { this.solto(c, dt, pl, t); c.quadro(dt, cam); } }
    for (const r of G.reinos) { const h = r.haras; if (!h) continue; const d = Math.hypot(h.x - cam.x, h.z - cam.z), P = this.pasto.get(r.id); if (d > 175) { if (P) { P.forEach((x) => x.sumir()); this.pasto.delete(r.id); } continue; } if (d < 160 && !P) { const L = []; for (let k = 0; k < (G.touch ? 2 : 3); k++) { const q = new Cavalo(this, (k + r.id.length) % 4, false), x = rr(-1, 1) * (CERCO.w - 1.9), z = CERCO.z + rr(-1, 1) * (CERCO.d - 1.9); q.l = { x, z }; q.yaw = R() * 6.28; q.ate = 0; const [X, Z] = this.no(h, x, z); q.pos.set(X, heightAt(X, Z), Z); L.push(q); } this.pasto.set(r.id, L); continue; } if (P) for (const q of P) this.pastar(q, h, P, dt, t, cam); }
  }
  solto(c, dt, pl, t) {
    const d = dist(c.pos, pl.pos); let alvo = 0, rumo = null; if (this.modo === 'vem') { if (d < 2.9) { this.modo = 'livre'; this.ate = t + 7; c.clip = 'alerta'; this.relincho(c); } else if (t - this.vemT > 13 && !pl.dead) { this.surgir(c.cor, true, this.preguica = (this.preguica || 0) + 1); this.vemT = t - 7; } else { const q = contorno(c, pl.pos, 0.9, dt, 1.1); rumo = Math.atan2(q.x - c.pos.x, q.z - c.pos.z); if (this.preso > t) rumo += this.ld * 1.3; alvo = (d > 14 ? 11 : d > 6 ? 6 : 2.4) * clamp(1.3 - Math.abs(ang(rumo - c.yaw)) * 0.7, 0.2, 1); if (q !== pl.pos) alvo = Math.min(alvo, dist(q, c.pos) < 5 ? 4 : 7); } }
    else if (t > (this.ate || 0)) { const x = R(); this.ate = t + rr(4, 10); c.clip = x < 0.55 ? 'come' : x < 0.8 ? 'parado' : 'alerta'; }
    if (this.modo === 'livre' && d < 1.05 && pl.state !== 'monta') { const e = Math.max(0.05, d); pl.pos.x += (pl.pos.x - c.pos.x) / e * dt * 2; pl.pos.z += (pl.pos.z - c.pos.z) / e * dt * 2; }
    c.v += clamp(alvo - c.v, -dt * 9, dt * 7); if (c.v < 0.05) c.v = 0; const g = c.yaw; if (rumo !== null) c.yaw += clamp(ang(rumo - c.yaw), -dt * 3.4, dt * 3.4); c.giro = (c.yaw - g) / Math.max(dt, 1e-3); const x0 = c.pos.x, z0 = c.pos.z; this.andar(c, dt); if (c.v > 1.5 && Math.hypot(c.pos.x - x0, c.pos.z - z0) < c.v * dt * 0.4 && !(this.preso > t)) { this.preso = t + 0.9; this.ld = R() < 0.5 ? 1 : -1; }
  }
  pastar(q, h, P, dt, t, cam) { // no cercado: pasta, anda um pouco, levanta a cabeça
    if (t > q.ate) { if (R() < 0.4) { q.alvo = { x: rr(-1, 1) * (CERCO.w - 1.8), z: CERCO.z + rr(-1, 1) * (CERCO.d - 1.8) }; q.ate = t + 14; } else { q.alvo = null; q.clip = ['come', 'come', 'parado', 'alerta'][(R() * 4) | 0]; q.ate = t + rr(5, 13); if (R() < 0.08) this.relincho(q); } }
    let v = 0; const g = q.yaw; if (q.alvo) { const dx = q.alvo.x - q.l.x, dz = q.alvo.z - q.l.z, d = Math.hypot(dx, dz); if (d < 0.5 || P.some((o) => o !== q && Math.hypot(o.l.x - q.l.x - dx / d * 1.2, o.l.z - q.l.z - dz / d * 1.2) < 1.5)) { q.alvo = null; q.ate = t + 3; q.clip = 'come'; } else { const f = ang(Math.atan2(dx, dz) + h.yaw - q.yaw); q.yaw += clamp(f, -dt * 1.6, dt * 1.6); v = Math.abs(f) < 0.9 ? this.passo.anda : 0.5; } }
    q.v += (v - q.v) * Math.min(1, dt * 3); if (q.v < 0.05) q.v = 0; q.giro = (q.yaw - g) / Math.max(dt, 1e-3); const a = q.yaw - h.yaw; q.l.x = clamp(q.l.x + Math.sin(a) * q.v * dt, -CERCO.w + 1.3, CERCO.w - 1.3); q.l.z = clamp(q.l.z + Math.cos(a) * q.v * dt, CERCO.z - CERCO.d + 1.3, CERCO.z + CERCO.d - 1.3); const [X, Z] = this.no(h, q.l.x, q.l.z); q.pos.set(X, heightAt(X, Z), Z); q.quadro(dt, cam);
  }
  // ---------- o cavalo de quem joga junto ----------
  retrato() { const c = this.meu; return this.G.pl.state === 'monta' && c ? [c.cor, Math.round(c.v * 10) / 10, Math.round(c.pos.y * 100) / 100, c.noAr ? 1 : 0] : null; }
  deAmigo(a, dt, on) { if (!on || !this.modelo) { if (a.cavalo) { a.cavalo.sumir(); a.cavalo = null; } return; } const m = a.monta, c = (a.cavalo ||= new Cavalo(this, m[0], true)); c.pintar(m[0]); const g = c.yaw; c.pos.set(a.pos.x, m[2], a.pos.z); if (!m[3]) { const h = heightAt(a.pos.x, a.pos.z); if (Math.abs(h - m[2]) < 1.2) c.pos.y = h; } c.yaw = a.yaw; c.giro = ang(c.yaw - g) / Math.max(dt, 1e-3); c.v += (m[1] - c.v) * Math.min(1, dt * 6); c.noAr = !!m[3]; c.quadro(dt, this.G.motor.camera.position); c.assento(w0); a.pos.x = w0.x; a.pos.z = w0.z; a.pos.y = w0.y; }
}
