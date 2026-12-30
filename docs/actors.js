// Personagens: carregamento dos modelos, animação, jogador e inimigos.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MODELS, TEXTURES } from './assets.js';
import { tune, heightAt, blocked, tronco, collide, clamp, lerp, onda } from './world.js';
import { perigo, CALMA } from './chars/alerta.js';
import { golpes, QUEBRA, GUARDA, ESTILO } from './mundo/golpes.js';
import { mirar } from './mundo/flechas.js'; import { contorno, vez, bateu, muro } from './mundo/rodeio.js';

const bytes = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer;
const loadTex = (u) => new Promise((ok, no) => new THREE.TextureLoader().load(u, (t) => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; ok(t); }, undefined, no));

export async function loadModels(progress) {
  const L = new GLTFLoader(), g = {}, names = Object.keys(MODELS); let n = 0;
  const [vt, st, pt] = await Promise.all([TEXTURES.viking, TEXTURES.skeleton, TEXTURES.props].map(loadTex));
  for (const k of names) { g[k] = await L.parseAsync(bytes(MODELS[k]), ''); progress(++n / names.length); }
  const std = (map, o) => tune(new THREE.MeshStandardMaterial({ map, roughness: 0.85, ...o }), 'base');
  const vm = std(vt), sm = std(st), pm = std(pt, { color: '#a5c0a0' }), props = {};
  const eyes = tune(new THREE.MeshStandardMaterial({ color: '#02131c', emissive: '#37c8ff', emissiveIntensity: 5 }), 'base');
  const shadow = (root, m) => root.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.material = m; } });

  const v = g.viking.scene; shadow(v, vm);
  for (const x of ['1H_Axe_Offhand', '2H_Axe', 'Mug']) v.getObjectByName(x).visible = false;
  v.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; });

  for (const x of ['skAxe', 'skBlade', 'skShield']) shadow(g[x].scene, sm);
  const undead = (gl, items) => { // une as partes do corpo numa malha só: menos chamadas de desenho
    const root = gl.scene, body = [], e = []; root.traverse((o) => { if (o.isSkinnedMesh) (/Eyes/.test(o.name) ? e : body).push(o); });
    const s0 = body[0], par = s0.parent;
    const join = (l, m, nm) => { const s = new THREE.SkinnedMesh(mergeGeometries(l.map((o) => o.geometry)), m); s.name = nm; s.bind(s0.skeleton, s0.bindMatrix); s.frustumCulled = false; s.castShadow = s.receiveShadow = m === sm; return s; };
    const a = join(body, sm, 'body'), b = join(e, eyes, 'eyes');
    body.concat(e).forEach((o) => o.removeFromParent()); par.add(a, b);
    root.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) { o.material = sm; o.castShadow = true; } });
    for (const [slot, it] of items) root.getObjectByName(slot).add(g[it].scene.clone());
    return root;
  };
  const warrior = undead(g.warrior, [['handslotr', 'skAxe'], ['handslotl', 'skShield']]), minion = undead(g.minion, [['handslotr', 'skBlade']]);

  for (const k of ['barrel', 'crate_A_big', 'weaponrack', 'resource_lumber', 'tent']) { // normaliza para 1 m de altura, base no chão
    const o = g[k].scene; shadow(o, pm); const b = new THREE.Box3().setFromObject(o), s = 1 / (b.max.y - b.min.y), w = new THREE.Group();
    o.scale.multiplyScalar(s); o.position.set(-(b.min.x + b.max.x) / 2 * s, -b.min.y * s, -(b.min.z + b.max.z) / 2 * s); w.add(o); props[k] = w;
  }
  return { viking: v, vClips: g.viking.animations, warrior, minion, sClips: g.warrior.animations, props };
}

export class Anim {
  constructor(root, clips) { this.mx = new THREE.AnimationMixer(root); this.a = {}; for (const c of clips) this.a[c.name] = this.mx.clipAction(c); this.cur = null; this.p = root.userData.personagem; }
  play(n, { fade = 0.18, once = false, speed = 1, restart = false } = {}) {
    if (this.livre && this.a[n + '_L']) n += '_L'; /* escudo nas costas */ const a = this.a[n]; if (this.cur === a && !restart) { a.timeScale = speed; return a; }
    const p = this.cur; a.reset(); a.timeScale = speed; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = once;
    this.p?.cair(/^Death/.test(n)); if (!/^G_Arco/.test(n)) this.p?.gestoDaMao(n); a.setEffectiveWeight(1).play(); if (p && p !== a) p.crossFadeTo(a, fade, false); this.cur = a; return a;
  }
  get t() { return this.cur ? this.cur.time / this.cur.getClip().duration : 0; }
}
const turn = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };
const angDiff = (a, b) => Math.abs(turn(a, b, 1) - a);

// anda no relevo respeitando encostas, mar e obstáculos
export function walk(p, dx, dz, rad, free, nada) { // nada: quem sabe nadar entra na água, mas não cai de píer ou convés sem pular
  const try1 = (x, z) => { const h = heightAt(x, z), d = Math.hypot(x - p.x, z - p.z); if (nada && h <= -0.75) return free || heightAt(p.x, p.z) - h < 0.35 + d * 1.6; return h > -0.75 && (free || h - heightAt(p.x, p.z) < d * 1.25 + 0.01); };
  if (try1(p.x + dx, p.z + dz)) { p.x += dx; p.z += dz; } else if (try1(p.x + dx, p.z)) p.x += dx; else if (try1(p.x, p.z + dz)) p.z += dz;
  collide(p, rad);
}

const soloMin = (p) => heightAt(p.x, p.z);

export class Player {
  constructor(m, G) {
    this.G = G; this.o = m.viking; this.o.scale.setScalar(0.88); this.an = new Anim(this.o, m.vClips);
    this.pos = this.o.position; this.v = new THREE.Vector3(); this.yaw = Math.PI; this.o.rotation.y = this.yaw;
    this.axe = this.o.getObjectByName('1H_Axe'); this.base = { hp: 100, st: 100, dmg: 22 };
    Object.assign(this, { maxHp: 100, maxSt: 100, dmg: 22, hp: 100, st: 100, state: 'move', t: 0, inv: 0, combo: 0, buf: 0, ground: true, coyote: 0, stWait: 0, step: 0, blockT: 0 });
    this.o.userData.personagem?.recolher(true, true); this.an.livre = !!this.o.userData.personagem?.guardado; this.an.play('Idle');
  }
  get dead() { return this.state === 'dead'; }
  // ---------- arco e barco ----------
  guardar(sim) { const p = this.o.userData.personagem; if (!p) { this.axe.visible = !sim; return; } p.oculta = sim ? new Set(['mao_d', 'mao_e']) : null; p.mostrar(); }
  sacar() { // troca machado e escudo pelo arco
    const { G } = this, p = this.o.userData.personagem; if (!(G.save.flechas > 0)) { if (G.time - (this.semT || -9) > 3) { this.semT = G.time; G.hud.toast('Sem flechas', 'Compre com um mercador ou recolha da caça', 2); } return; }
    this.state = 'arco'; this.t = 0; this.puxa = 0; if (p) { p.recolher(true); p.punho(true); } else this.guardar(true); if (p && !this.arco) { this.arco = p.sis.modelo('peca', 'mao_e', 'arco_02', p.ficha.pecas?.corpo) || 1; if (this.arco !== 1) this.arco.pedir(0, 5).then(() => { const o = this.arcoO = this.arco.g[0].scene.clone(); o.traverse((m) => { if (m.isMesh) { m.material = p.sis.mat.de(m.material, p.ficha.cores, !!m.geometry.attributes.color); m.castShadow = true; } }); p.encaixe('mao_e').add(o); o.visible = this.state === 'arco'; }); p.encaixe('mao_d').add(G.mundo.flechaMao); }
    if (this.arcoO) this.arcoO.visible = true; if (this.an.a.G_ArcoPuxa) this.an.play('G_ArcoPuxa', { once: true, fade: 0.15, speed: 1, restart: true }); G.audio.whoosh();
  }
  guardarArco() { this.guardar(false); this.o.userData.personagem?.punho(); if (this.arcoO) this.arcoO.visible = false; this.G.mundo.flechaMao.visible = false; if (this.state === 'arco') this.state = 'move'; }
  mirando(dt, I, can, mv) {
    const { G } = this, fl = G.mundo.flechaMao; this.yaw = turn(this.yaw, G.cam.yaw + Math.PI, 1 - Math.exp(-dt * 16)); this.puxa = Math.min(1, this.puxa + dt / (this.soltou ? 99 : 0.8)); if (fl.parent) { fl.visible = !this.soltou && this.t > 0.18; const k = fl.parent, d = this.dirMira ||= new THREE.Vector3(); this.pontaria(d); fl.position.set(0, 0, 0); k.updateWorldMatrix(true, false); const q = k.getWorldQuaternion(new THREE.Quaternion()).invert(); fl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().applyQuaternion(q)); fl.position.copy(d).multiplyScalar(0.62).applyQuaternion(q); }
    if (this.soltou) { if (this.t > 0.42) { this.soltou = false; if (I.arco && can && G.save.flechas > 0) this.sacar(); else this.guardarArco(); } return; }
    if (!can || I.block || I.take('dodge')) { this.guardarArco(); return; } if (this.an.a.G_ArcoMira && (this.puxa >= 1 || this.an.t > 0.96)) this.an.play(mv ? 'G_ArcoAnda' : 'G_ArcoMira', { fade: 0.2 });
    if (!I.arco) { if (this.puxa < 0.28) { this.guardarArco(); return; } const d = new THREE.Vector3(), alvo = this.pontaria(d, true), k = this.puxa, v = 24 + 26 * k, de = new THREE.Vector3(this.pos.x + Math.sin(this.yaw) * 0.55, this.pos.y + 1.52, this.pos.z + Math.cos(this.yaw) * 0.55); G.flechas.atirar(de, G.balistica(de, alvo, v), { dono: 'eu', dano: (18 + 30 * k) * (1 + (this.dmg - 22) / 60) }); G.save.flechas--; this.soltou = true; this.t = 0; if (this.an.a.G_ArcoSolta) this.an.play('G_ArcoSolta', { once: true, fade: 0.05, restart: true }); G.audio.corda(); G.shake(0.12); }
  }
  pontaria(d, ajuda) { // para onde a mira aponta; com ajuda, gruda de leve no bicho mais próximo do centro
    const { G } = this, c = G.motor.camera, o = c.position, f = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion); let r = 70; for (let s = 4; s < 90; s += 2) if (heightAt(o.x + f.x * s, o.z + f.z * s) > o.y + f.y * s) { r = s; break; } const p = o.clone().addScaledVector(f, r);
    if (ajuda) { let m = 0, lim = G.touch ? 0.13 : 0.055, L = [...G.enemies.filter((e) => e.alive && e.state !== 'buried').map((e) => [e.pos, e.tall * 0.6, null]), ...G.fauna.lista.filter((b) => b.alive && Math.abs(b.pos.x - this.pos.x) < 80 && Math.abs(b.pos.z - this.pos.z) < 80).map((b) => [b.pos, b.E.peito, b])]; const q = new THREE.Vector3(); for (const [e, h, b] of L) { q.set(e.x, e.y + h, e.z); const dd = q.distanceTo(this.pos), t = dd / 44; if (b) { q.x += Math.sin(b.yaw) * b.v * t; q.z += Math.cos(b.yaw) * b.v * t; } const a = q.clone().sub(o).normalize().angleTo(f); if (dd > 2 && a < lim) { lim = a; m = q.clone(); } } if (m) p.copy(m); } d.set(p.x - this.pos.x, p.y - this.pos.y - 1.5, p.z - this.pos.z).normalize(); return p;
  }
  // ---------- na água ----------
  mergulhar(v = 0) { // entra na água: guarda as armas e passa a nadar
    const { G, pos: p } = this; if (this.state === 'arco') this.guardarArco(); const y = onda(p.x, p.z); this.state = 'nada'; this.t = 0; this.molhado = true; this.ground = true; this.v.y = Math.min(0, v) * 0.55; this.facaT = 0; this.arranco = 0; this.nadou = 0; this.guardar(true); const f = clamp(-v / 9, 0.15, 1.4); G.oceano?.espirro(p.x, y, p.z, 0.5 + f); G.audio.agua(0.5 + f * 0.6); if (f > 0.7) G.shake(0.25); G.oceano?.caiuNaAgua(p); if (!G.save.dicaNado) { G.save.dicaNado = 1; G.hud.toast('Na água', G.touch ? 'Volte à praia ou toque em Usar perto de um barco. Atacar usa a faca' : 'Volte à praia ou aperte E perto de um barco. Clique usa a faca', 5); }
  }
  sairDaAgua() { this.state = 'move'; this.molhado = false; this.ground = true; this.v.y = 0; this.guardar(false); this.an.play('Idle', { fade: 0.3 }); }
  nadar(dt, I) {
    const { G, pos: p } = this, play = G.mode === 'play' && !this.dead, mv = play && I.moving, sup = onda(p.x, p.z), h = heightAt(p.x, p.z), rapido = mv && I.sprint && this.st > 1 && !this.tired; this.facaT -= dt; this.arranco -= dt; this.nadou += dt; G.sprinting = rapido;
    if (rapido) { this.st -= dt * 8; this.stWait = 0.6; if (this.st <= 1.2) this.tired = true; } else if (mv) this.st -= dt * 1.5; else if (this.stWait <= 0) this.st = Math.min(this.maxSt, this.st + dt * 5); if (this.st > 22) this.tired = false; if (this.st < 0) this.st = 0; const gelo = G.oceano?.gelado(p) ? 1.1 : 0; if (!this.dead && (this.st <= 0.5 || gelo)) { this.hp -= dt * ((this.st <= 0.5 ? 3.2 : 0) + gelo); if (this.hp <= 0) { this.hp = 0; this.state = 'dead'; this.causa = 'afogou'; this.t = 0; G.onDeath(); return; } }
    if (play) { if (I.take('dodge') && this.arranco < 0 && this.spend(16)) { this.arranco = 0.45; this.inv = 0.4; this.aim = mv ? I.dir : this.yaw; this.yaw = this.aim; G.audio.agua(0.6); G.oceano?.espirro(p.x, sup, p.z, 0.5); } if (this.buf > 0 && this.facaT < 0.05 && this.spend(9)) { this.buf = 0; this.facaT = 0.62; this.furou = false; const a = G.oceano?.maisPerto(p, 6); if (a) this.yaw = Math.atan2(a.pos.x - p.x, a.pos.z - p.z); this.an.play(this.an.a.G_Faca ? 'G_Faca' : '1H_Melee_Attack_Chop', { once: true, fade: 0.08, speed: 1.1, restart: true }); } I.take('jump'); }
    if (this.facaT > 0 && this.facaT < 0.34 && !this.furou) { this.furou = true; const n = G.oceano?.golpe(this, { dmg: 1.05 }) || 0; if (n) { G.stop = 0.05; G.audio.hit(); G.shake(0.2); } else G.audio.whoosh(); }
    const sp = this.arranco > 0 ? 7.5 : this.facaT > 0 ? 0.8 : rapido ? 3.5 : mv ? 2.1 : 0, a = this.arranco > 0 ? this.aim : I.dir, k = 1 - Math.exp(-dt * (this.arranco > 0 ? 9 : 2.6)); this.v.x += (Math.sin(a) * sp * (sp ? 1 : 0) - this.v.x) * k; this.v.z += (Math.cos(a) * sp * (sp ? 1 : 0) - this.v.z) * k; if (mv && this.facaT <= 0) this.yaw = turn(this.yaw, I.dir, 1 - Math.exp(-dt * 5));
    walk(p, this.v.x * dt, this.v.z * dt, 0.42, true, true); G.oceano?.foraDoCasco(p, 0.45);
    this.v.y += ((sup - 1.42 - p.y) * 26 - this.v.y * 5.5) * dt; p.y = Math.max(p.y + this.v.y * dt, soloMin(p) - 0.1); const v = Math.hypot(this.v.x, this.v.z);
    if (this.facaT <= 0) { const c = v > 2.7 ? 'G_NadaRapido' : v > 0.7 ? 'G_Nada' : 'G_Boia'; this.an.play(this.an.a[c] ? c : 'Idle', { fade: 0.35, speed: c === 'G_Boia' ? 1 : c === 'G_Nada' ? clamp(v / 2, 0.6, 1.3) : clamp(v / 3.3, 0.7, 1.4) }); }
    this.step += v * dt; if (this.step > 1.5) { this.step = 0; G.audio.step(1.4, true); const s = Math.sin(this.yaw), c = Math.cos(this.yaw); G.fx.splash(p.x + s * 0.7, sup, p.z + c * 0.7); } if (G.oceano && Math.random() < dt * (2 + v * 5)) G.oceano.espuma(p.x, sup, p.z, 0.5 + v * 0.12);
    const seco = heightAt(p.x, p.z); if (sup - seco < 1.12 && this.nadou > 0.3) { p.y = Math.max(p.y, seco - 0.1); this.sairDaAgua(); }
  }
  place(x, z) { if (this.molhado) { this.molhado = false; this.guardar(false); } this.pos.set(x, heightAt(x, z), z); this.v.set(0, 0, 0); this.state = 'move'; this.an.play('Idle'); }
  spend(n) { if (this.st < 4) { this.G.hud.pulse('st'); return false; } this.st = Math.max(0, this.st - n); this.stWait = 0.75; return true; }
  attack(chain) {
    const contra = this.contra > this.G.time && this.G.time, G0 = golpes(this.ars), k = contra ? 2 : chain ? (this.combo + 1) % 3 : 0; if (!contra && !this.spend(G0[k].st || 13)) return; this.combo = k; const c = this.g = contra ? { ...G0[2], sp: G0[2].sp * 1.2, dmg: G0[2].dmg * 1.2 } : G0[k]; if (contra) { this.contra = 0; this.G.hud.pop(this.pos, 'Contra-ataque!', 'parry', 2.3); } /* depois de aparar, o próximo golpe sai forte e sem gastar fôlego */ this.state = 'attack'; this.did = false; this.t = 0; this.buf = 0;
    const A = this.ars; this.an.play(this.an.a[c.n] ? c.n : '1H_Melee_Attack_Chop', { once: true, speed: c.sp * (A?.vel || 1), fade: 0.08, restart: true });
    const { G } = this; let best = null, bd = 5; const want = G.input.moving ? G.input.dir : this.yaw, T = G.trava?.alvo; // mira assistida
    for (const e of [...G.enemies, ...(G.fauna?.hostis() || [])]) if (e.alive && e.state !== 'buried') { const d = Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z), a = angDiff(want, Math.atan2(e.pos.x - this.pos.x, e.pos.z - this.pos.z)); if (d < 5 && a < 1.15 && d + a * 1.5 < bd) { bd = d + a * 1.5; best = e; } } if (T && Math.hypot(T.pos.x - this.pos.x, T.pos.z - this.pos.z) < 6 && (!best || angDiff(want, Math.atan2(T.pos.x - this.pos.x, T.pos.z - this.pos.z)) < 1.9)) best = T;
    this.aim = best ? Math.atan2(best.pos.x - this.pos.x, best.pos.z - this.pos.z) : want; this.aimD = best ? Math.hypot(best.pos.x - this.pos.x, best.pos.z - this.pos.z) - best.rad : 9;
    G.audio.swing(this.combo === 2);
  }
  hurt(d, from, heavy) {
    if (this.inv > 0 || this.dead || this.G.mode !== 'play') return 'miss';
    const dir = Math.atan2(from.pos.x - this.pos.x, from.pos.z - this.pos.z), G = this.G;
    if (this.state === 'block' && angDiff(this.yaw, dir) < 1.3) {
      const parry = this.aparaJa && this.blockT < (G.touch ? 0.3 : 0.24); G.fx.spark(this.pos.x + Math.sin(dir) * 0.7, this.pos.y + 1.3, this.pos.z + Math.cos(dir) * 0.7, parry ? 26 : 10); G.audio.clang(parry);
      if (parry) { from.stagger(1.7); this.contra = G.time + 1.7; G.slow = 0.35; G.shake(0.25); G.hud.pop(from.pos, 'Aparou!', 'parry', from.tall); this.st = Math.min(this.maxSt, this.st + 25); return 'parry'; }
      this.st -= d * 1.1 * (this.ars?.bloq ?? 1); this.stWait = 0.9; G.shake(0.2); this.an.play('Block_Hit', { once: true, speed: 1.8, fade: 0.05, restart: true });
      if (this.st > 0) { this.v.x -= Math.sin(dir) * 3; this.v.z -= Math.cos(dir) * 3; return 'block'; }
      this.st = 0; d *= 0.5;
    }
    d *= 1 - (this.ars?.def || 0); if (G.valhalla?.ativo && this.hp - d <= 0) { G.valhalla.tombou(); return 'hit'; }
    this.hp -= d; this.inv = 0.45; G.stop = Math.max(G.stop || 0, heavy ? 0.075 : 0.04); G.hud.hurt(); G.audio.hurt(); G.shake(heavy ? 0.7 : 0.4); G.fx.blood(this.pos.x, this.pos.y + 1.3, this.pos.z);
    this.v.x = -Math.sin(dir) * (heavy ? 9 : 4); this.v.z = -Math.cos(dir) * (heavy ? 9 : 4);
    if (this.hp <= 0) { this.hp = 0; this.state = 'dead'; this.t = 0; this.an.play('Death_A', { once: true }); G.onDeath(); } else if (this.state === 'bordo' || this.state === 'nada' || this.state === 'carona' || this.state === 'monta') { /* segue no leme, nadando ou na sela */ } else if (heavy || this.state !== 'attack') { if (this.state === 'arco') this.guardarArco(); this.state = 'hit'; this.t = 0; this.an.play('Hit_A', { once: true, speed: 1.5, fade: 0.06, restart: true }); }
    return 'hit';
  }
  gesto(n, yaw) { const a = { acena: 'G_Acena', fora: 'G_Fora', calma: 'G_Calma', conversa1: 'G_Conversa1', brinda: 'G_Brinda' }[n]; if (this.state !== 'move' || !this.ground) return; this.yawG = yaw; this.state = 'gesto'; this.t = 0; if (this.an.a[a]) { this.an.play(a, { once: true, fade: 0.22, restart: true }); this.durG = Math.min(2.2, this.an.cur.getClip().duration); } else this.durG = 0.6; }
  vigiar(dt) { // armas e escudo guardados enquanto está tudo calmo; vão para as mãos ao bloquear, atacar ou sentir perigo
    const p = this.o.userData.personagem, G = this.G; if (!p) return; this.alertaT = (this.alertaT || 0) - dt; if (['attack', 'block', 'hit'].includes(this.state)) this.alertaT = CALMA; else if ((this.vigiaT = (this.vigiaT || 0) - dt) < 0) { this.vigiaT = 0.25; if (G.mode !== 'title' && (G.vila?.crime?.n || perigo(G, this.pos.x, this.pos.z, 15))) this.alertaT = CALMA; } if (!this.dead) p.recolher(this.alertaT <= 0 || this.state === 'arco'); this.an.livre = !!p.guardado;
  }
  viver(dt) { this.vigiar(dt); // olhar e rosto do jogador
    const pp = this.o.userData.personagem; if (!pp) return; const G = this.G, v = this.vida ||= pp.viver(), n = G.vila?.papo?.n || G.vila?.foco, e = [...G.enemies, ...(G.fauna?.hostis() || [])].filter((q) => q.alive && q.state !== 'buried' && q.dist < 9).sort((a, b) => a.dist - b.dist)[0], alvo = this.dead || this.state === 'dodge' ? null : e ? { x: e.pos.x, y: e.pos.y + e.tall * 0.8, z: e.pos.z } : n ? { x: n.x, y: n.y + 1.6, z: n.z } : null;
    if (alvo) v.alvo = alvo; else if (this.dead) v.alvo = null; else { const a = G.cam.yaw + Math.PI, d = turn(this.yaw, a, 1) - this.yaw, k = Math.abs(d) < 1.6 ? d : 0; v.alvo = { x: this.pos.x + Math.sin(this.yaw + k) * 9, y: this.pos.y + 1.6 - Math.sin(G.cam.pitch - 0.2) * 3, z: this.pos.z + Math.cos(this.yaw + k) * 9 }; }
    v.dorme = this.dead; v.humor = this.state === 'attack' || this.state === 'block' ? -1 : 0; v.grito = this.state === 'attack' ? 0.45 : this.state === 'hit' ? 0.6 : 0; v.modo = this.molhado ? null : this.dead ? 'chao' : this.ground && !['bordo', 'carona', 'nada', 'dodge', 'monta'].includes(this.state) ? 'pe' : null; v.depois(dt, this.yaw, this.pos, true);
  }
  update(dt) {
    const { G } = this, I = G.input, p = this.pos; this.t += dt; this.inv -= dt; this.buf -= dt; this.stWait -= dt;
    if (this.state === 'bordo') { if (this.stWait <= 0) this.st = Math.min(this.maxSt, this.st + dt * 26); G.sprinting = false; G.frota.pilotar(this, dt); this.o.rotation.y = this.yaw; this.vida?.antes(); this.an.mx.update(dt); this.viver(dt); return; }
    if (this.state === 'carona') { G.sprinting = false; this.buf = 0; I.take('attack'); G.juntos.viajar(this, dt); this.o.rotation.y = this.yaw; this.vida?.antes(); this.an.mx.update(dt); this.viver(dt); return; }
    if (this.state === 'monta') { if (I.take('attack')) this.buf = 0.35; G.montaria.cavalgar(this, dt, I); this.o.rotation.y = this.yaw; this.vida?.antes(); this.an.mx.update(dt); this.viver(dt); if (this.fio > 0) this.fio -= dt; return; }
    if (this.state === 'nada') { if (I.take('attack')) this.buf = 0.35; this.nadar(dt, I); this.o.rotation.y = this.yaw; this.vida?.antes(); this.an.mx.update(dt); this.viver(dt); return; }
    if (this.state === 'pesca') { if (I.take('attack')) this.buf = 0; G.sprinting = false; if (this.stWait <= 0) this.st = Math.min(this.maxSt, this.st + dt * 34); G.pesca.jogador(dt, I); this.o.rotation.y = this.yaw; this.vida?.antes(); this.an.mx.update(dt); this.viver(dt); return; }
    if (this.dead && this.molhado) { this.pos.y += (onda(p.x, p.z) - 1.25 - Math.min(2.4, this.t * 0.45) - p.y) * Math.min(1, dt * 3); this.o.rotation.y = this.yaw; this.vida?.antes(); this.an.mx.update(dt); this.viver(dt); return; }
    if (this.stWait <= 0) this.st = Math.min(this.maxSt, this.st + dt * (this.state === 'block' ? 12 : 34));
    const play = G.mode === 'play', mv = play && I.moving, h0 = heightAt(p.x, p.z), wade = clamp(-h0 * 1.2, 0, 0.55);
    if (I.take('attack')) this.buf = 0.35;
    let tx = 0, tz = 0, acc = 14; const can = play && this.state !== 'dead';

    if (this.state === 'move' || this.state === 'block') {
      const block = can && I.block && this.ground && this.st > 1; this.blockT = block ? (this.state === 'block' ? this.blockT + dt : 0) : 0; if (block) { if (this.state !== 'block') this.aparaJa = G.time - (this.fimBlock ?? -9) > 0.3; /* piscar o escudo sem parar não apara */ this.fimBlock = G.time; } const T = G.trava?.alvo, olho = T || block ? G.trava?.frente() ?? null : null; this.state = block ? 'block' : 'move';
      const sprint = mv && I.sprint && !block && this.st > 0 && !this.tired; if (sprint && this.ground) { this.st -= dt * 9; this.stWait = 0.5; if (this.st <= 1) this.tired = true; } if (this.st > 25) this.tired = false;
      const sp = (block ? 2.2 : sprint ? 8.6 : 5.3 * (I.mag || 1)) * (1 - wade) * (this.frioT > 0 ? 0.62 : 1); if (this.frioT > 0) this.frioT -= dt; G.sprinting = sprint;
      if (mv) { tx = Math.sin(I.dir) * sp; tz = Math.cos(I.dir) * sp; }
      this.yaw = turn(this.yaw, block ? olho ?? G.cam.yaw + Math.PI : mv ? I.dir : olho ?? this.yaw, 1 - Math.exp(-dt * 13));
      if (block) { if (this.an.cur !== this.an.a.Block_Hit || this.an.t > 0.7) this.an.play(this.blockT < 0.2 ? 'Block' : 'Blocking', { fade: 0.1, speed: 1.6 }); }
      else if (!this.ground) this.an.play('Jump_Idle', { fade: 0.15 });
      else if (this.landT > 0 && !mv) this.landT -= dt;
      else { const v = Math.hypot(this.v.x, this.v.z); if (v < 0.6) this.an.play('Idle', { fade: 0.2 }); else if (v < 3) this.an.play('Walking_A', { speed: v / 2, fade: 0.2 }); else this.an.play(v > 7 ? 'Running_B' : 'Running_A', { speed: v > 7 ? v / 6 : v / 5, fade: 0.2 }); }
      if (can) {
        if (this.buf > 0 && this.ground) this.attack(false);
        else if (I.arco && this.ground && !block && G.mundo) this.sacar();
        else if (I.take('dodge') && this.ground && this.spend(20)) { this.state = 'dodge'; this.t = 0; this.inv = 0.38; this.aim = mv ? I.dir : this.yaw; this.yaw = this.aim; this.an.play('Dodge_Forward', { once: true, speed: 0.95, fade: 0.05, restart: true }); G.audio.whoosh(); }
        else if (I.take('jump') && (this.ground || this.coyote > 0) && this.spend(8)) { this.v.y = 8.6; this.ground = false; this.coyote = 0; this.an.play('Jump_Start', { once: true, speed: 1.6, fade: 0.06 }); G.audio.whoosh(); }
      }
    } else if (this.state === 'attack') {
      const c = this.g, a = this.an.t; this.yaw = turn(this.yaw, this.aim, 1 - Math.exp(-dt * 16));
      if (a < c.hit + 0.06) { const l = this.aimD > 1.5 ? (this.combo === 2 ? 6.5 : 5) : 0.6; tx = Math.sin(this.aim) * l; tz = Math.cos(this.aim) * l; }
      if (!this.did && a >= c.hit) { this.did = true; this.strike(c); }
      if (a > c.hit + 0.08 && I.take('dodge') && this.spend(20)) { this.state = 'dodge'; this.t = 0; this.inv = 0.38; this.aim = this.yaw = mv ? I.dir : this.yaw; this.an.play('Dodge_Forward', { once: true, fade: 0.05, restart: true }); G.audio.whoosh(); }
      else if (a > c.hit + 0.16 && this.buf > 0) this.attack(true); else if (a > c.end) this.state = 'move';
    } else if (this.state === 'dodge') { acc = 40; const k = 1 - clamp((this.t - 0.25) / 0.2); tx = Math.sin(this.aim) * 11.5 * k; tz = Math.cos(this.aim) * 11.5 * k; if (this.t > 0.42) this.state = 'move'; }
    else if (this.state === 'hit') { acc = 7; if (this.t > 0.36) this.state = 'move'; }
    else if (this.state === 'gesto') { this.yaw = turn(this.yaw, this.yawG, 1 - Math.exp(-dt * 8)); if (mv || this.t > this.durG || this.buf > 0 || I.block) this.state = 'move'; }
    else if (this.state === 'arco') { this.mirando(dt, I, can, mv); if (mv && this.state === 'arco') { tx = Math.sin(I.dir) * 1.9; tz = Math.cos(I.dir) * 1.9; } }
    else if (this.state === 'use') { if (this.t > 1.1) this.state = 'move'; }
    else if (this.state === 'cheer') { if (this.t > 1.6 || mv) this.state = 'move'; }
    else acc = 5;
    if (this.state !== 'move' && this.state !== 'block') G.sprinting = false;

    const k = 1 - Math.exp(-dt * (this.ground ? acc : 3)); this.v.x += (tx - this.v.x) * k; this.v.z += (tz - this.v.z) * k;
    walk(p, this.v.x * dt, this.v.z * dt, 0.42, !this.ground, !!G.oceano);
    const h = heightAt(p.x, p.z);
    if (h < -0.75 && G.oceano) { const sup = onda(p.x, p.z); if (sup - h > 1.38 && (this.ground ? p.y - h < 0.6 : p.y < sup - 0.85)) { this.mergulhar(this.ground ? 0 : this.v.y); return; } }
    if (this.ground && this.molhado) this.molhado = false;
    if (this.ground) { if (p.y - h > 0.45) { this.ground = false; this.coyote = 0.12; this.v.y = 0; } else p.y = lerp(p.y, h, 1 - Math.exp(-dt * 26)); }
    if (!this.ground) {
      this.coyote -= dt; this.v.y -= 23 * dt; p.y += this.v.y * dt;
      if (p.y <= h) { p.y = h; this.ground = true; this.landT = 0.25; if (this.v.y < -4) { if (!mv && this.state === 'move') this.an.play('Jump_Land', { once: true, speed: 1.7, fade: 0.06 }); G.fx.dust(p.x, h, p.z, 9); G.audio.step(1.6); } this.v.y = 0; }
    }
    const sp = Math.hypot(this.v.x, this.v.z);
    if (this.ground && sp > 1.5 && this.state !== 'attack') { this.step += sp * dt; if (this.step > (sp > 7 ? 2.5 : 1.85)) { this.step = 0; G.audio.step(h < 0.05 ? 2 : 0.8, h < 0.05); if (h < 0.05) G.fx.splash(p.x, 0.05, p.z); else if (sp > 7) G.fx.dust(p.x, h, p.z, 2); } }
    this.o.rotation.y = this.yaw; this.vida?.antes(); this.an.mx.update(dt); this.viver(dt); if (this.fio > 0) this.fio -= dt;
  }
  strike(c) {
    const { G } = this; let n = 0;
    for (const e of G.enemies) if (e.alive && e.state !== 'buried') {
      const dx = e.pos.x - this.pos.x, dz = e.pos.z - this.pos.z, d = Math.hypot(dx, dz) - e.rad;
      const area = c.area && d < c.area; if (Math.abs(e.pos.y - this.pos.y) < 2.2 && (area || (d < 2.35 + (this.ars?.alc || 0) + (c.alc || 0) && (d < 0.4 || angDiff(this.yaw, Math.atan2(dx, dz)) < (c.arco || 1.15)))) && !muro(this.pos, e.pos)) { const costas = this.ars?.tipo === 'faca' && !e.K.chefe && angDiff(e.yaw, Math.atan2(dx, dz)) < 0.95; if (costas) G.hud.pop(e.pos, 'Pelas costas!', 'parry', e.tall + 0.4); e.hurt(this.dmg * (this.fio > 0 ? 1.15 : 1) * c.dmg * (costas ? 1.9 : 1) * lerp(0.9, 1.1, Math.random()), this.combo === 2, null, QUEBRA[this.ars?.tipo] || 1); n++; }
    }
    if (c.area) { const x = this.pos.x + Math.sin(this.yaw) * 1.1, z = this.pos.z + Math.cos(this.yaw) * 1.1; G.fx.ring(x, heightAt(x, z), z, c.area, [1.5, 1.05, 0.6]); G.audio.slam(); G.shake(0.35); }
    n += G.vila?.golpe(this, c) || 0; n += G.fauna?.golpe(this, c) || 0; n += G.oceano?.golpe(this, c) || 0; if (n) G.arsenal?.bateu();
    if (n) { G.stop = this.combo === 2 ? 0.1 : 0.055; G.shake(this.combo === 2 ? 0.4 : 0.18); G.audio.hit(this.combo === 2); } else if (this.combo === 2) G.fx.dust(this.pos.x + Math.sin(this.yaw) * 1.6, this.pos.y, this.pos.z + Math.cos(this.yaw) * 1.6, 8);
  }
}

import { TIPO, FALAS, CRESCE, tipoDe } from './mundo/foras.js';
const K0 = (e) => e.kind === 'jarl';
export const KIND = {
  minion: { hp: 105, dmg: 13, sp: 4.4, sc: 1, reach: 1.8, tell: 0.7, src: 'minion', vivo: true, mata: true }, // ladrão ou vândalo
  warrior: { hp: 195, dmg: 25, sp: 4.4, sc: 1.02, reach: 2, tell: 0.6, src: 'warrior', vivo: true, mata: true }, // matador de aluguel
  pirata: { hp: 170, dmg: 27, cd: 0.9, sp: 3.9, sc: 1, reach: 1.9, tell: 0.66, firme: 0.3, src: 'warrior', vivo: true },
  capitao: { hp: 370, dmg: 37, cd: 0.9, sp: 4, sc: 1.04, reach: 2.05, tell: 0.6, firme: 0.5, src: 'warrior', vivo: true },
  jarl: { hp: 1100, dmg: 36, sp: 4.5, sc: 1.14, reach: 2.7, tell: 0.58, src: 'warrior', vivo: true, mata: true, chefe: true },
  troll: { hp: 1540, dmg: 51, sp: 3.5, sc: 1.7, reach: 3.3, tell: 0.78, src: 'warrior', vivo: true, chefe: true, magia: 'pedra' },
  gelo: { hp: 1650, dmg: 51, sp: 3.8, sc: 1.8, reach: 3.4, tell: 0.66, src: 'warrior', vivo: true, chefe: true, magia: 'gelo' },
  fogo: { hp: 1800, dmg: 49, sp: 4, sc: 1.8, reach: 3.4, tell: 0.6, src: 'warrior', vivo: true, chefe: true, magia: 'fogo' },
};
const EATK = { '1H_Melee_Attack_Chop': 0.42, '1H_Melee_Attack_Slice_Diagonal': 0.38, '1H_Melee_Attack_Slice_Horizontal': 0.38, '1H_Melee_Attack_Jump_Chop': 0.47, '2H_Melee_Attack_Spin': 0.45, '1H_Melee_Attack_Stab': 0.44, '2H_Melee_Attack_Slice': 0.4 };

export class Draugr {
  constructor(m, G, kind, x, z, camp, buried) {
    const imp = m.fabrica?.[kind]?.(), quemE = imp?.o.userData.personagem?.ficha, tipo = KIND[kind].mata && !KIND[kind].chefe ? tipoDe(quemE?.id, kind) : null, K = tipo ? { ...KIND[kind], ...TIPO[tipo] } : KIND[kind]; this.tipo = tipo; Object.assign(this, { G, kind, K, camp, hp: K.hp, max: K.hp, alive: true, rad: 0.45 * K.sc, tall: (K.vivo ? 1.9 : 2.35) * K.sc, home: { x, z }, state: buried ? 'buried' : 'idle', t: 0, cd: 1 + Math.random(), flash: 0, side: Math.random() < 0.5 ? -1 : 1, kv: new THREE.Vector3(), dist: 99 }); this.medir();
    this.o = imp ? imp.o : cloneSkinned(m[K.src]); this.o.scale.setScalar(K.sc); this.pos = this.o.position; this.pos.set(x, heightAt(x, z), z); this.yaw = Math.random() * 6; this.o.rotation.y = this.yaw;
    { const p = this.o.userData.personagem; if (p) p.corta = true; } /* fora da vista não é desenhado */ this.mats = []; this.own = new Map(); this.copias = new Set(); this.vestir();
    this.eye ||= { emissive: new THREE.Color(), emissiveIntensity: 0, dispose() {} };
    if (kind === 'jarl') { if (!imp) this.mats.forEach((c) => c.color.set('#9fb4c9')); this.eye.emissive.set('#ff3a1a'); }
    this.an = new Anim(this.o, imp ? imp.clips : m.sClips); { const f = this.o.userData.personagem?.ficha, chefe = K.chefe; const arma = f?.pecas?.mao_d?.split('_')[0]; this.est = (K.vivo && !chefe && (ESTILO[arma] || ESTILO[f?.estilo])) || ESTILO.machado; if (K.vivo && !K.magia && this.an.a.G_CorreArma) this.jeito = { Idle: ['G_ParadoArma', 1], Walking_D_Skeletons: ['G_AndaArma', 0.62], Running_C: ['G_CorreArma', 0.86] }; if (this.jeito) { const an = this.an, toca = an.play.bind(an); an.play = (n, o = {}) => { const j = this.jeito[n]; return j ? toca(j[0], { ...o, speed: (o.speed || 1) * j[1] }) : toca(n, o); }; } this.arqueiro = !!this.est.perto && !!this.an.a.G_ArcoPuxa; this.escudo = !chefe && !this.arqueiro && /^escudo/.test(f?.pecas?.mao_e || '') && !!this.an.a.Blocking; this.guarda = GUARDA; } if (buried) this.o.visible = false; else { this.an.play('Idle'); this.an.mx.update(Math.random() * 2); this.o.userData.personagem?.recolher(true, true); } G.scene.add(this.o);
  }
  escolherAlvo(dt) { // quem enfrentar: o jogador ou alguém do bando dele
    const { G, pos } = this; let L = G.alvos || G.bandoVivo; if (!L?.length || this.camp === 'motim') return G.pl; /* no convés só conta quem está a bordo */ if (this.camp === 'mar') { L = G.juntos?.aBordo() || []; if (!L.length) return this.alvo = G.pl; } if (this.alvo && this.alvo !== G.pl && (!this.alvo.alive || this.alvo.state === 'caido')) this.alvoT = 0; if ((this.alvoT = (this.alvoT || 0) - dt) > 0) return this.alvo || G.pl; this.alvoT = 0.8 + Math.random(); let m = G.pl, md = G.pl.dead ? 1e9 : Math.hypot(G.pl.pos.x - pos.x, G.pl.pos.z - pos.z) * 0.8; for (const a of L) if (a.alive && a.state !== 'caido' && (!a.so || a.so === this.camp)) { const q = Math.hypot(a.pos.x - pos.x, a.pos.z - pos.z) + (this.tocha && a.so ? -45 : a.peso || 0) + (a.so ? [0, 10, 70][Math.min(2, G.enemies.reduce((n, e) => n + (e !== this && e.alive && e.alvo === a ? 1 : 0), 0))] : G.enemies.reduce((n, e) => n + (e !== this && e.alive && e.alvo === a ? 1.6 : 0), 0)); /* no máximo dois na mesma porta */ if (q < md) { md = q; m = a; } } return this.alvo = m;
  }
  // emboscada: estavam escondidos no mato ou atrás de alguma coisa, fora da vista, e chegam correndo
  esconderijo() {
    const { G } = this, p = G.pl.pos, c = G.motor?.camera, olha = c ? c.getWorldDirection(new THREE.Vector3()) : null; let m = null, mq = -1e9;
    for (let k = 0; k < 40; k++) { const a = Math.random() * 6.283, d = 13 + Math.random() * 7, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d, y = heightAt(x, z); if (y < 0.7 || Math.abs(y - p.y) > 5 || blocked(x, y + 1, z)) continue; let q = -Math.hypot(x - this.home.x, z - this.home.z) * 0.02; if (olha) { const v = ((x - c.position.x) * olha.x + (z - c.position.z) * olha.z) / Math.hypot(x - c.position.x, z - c.position.z) / Math.max(0.2, Math.hypot(olha.x, olha.z)); if (v < 0.35) q += 3; } for (const s of [0.35, 0.55, 0.75, 0.9]) { const tx = lerp(p.x, x, s), tz = lerp(p.z, z, s), ty = lerp(p.y, y, s) + 1.2; if (ty < heightAt(tx, tz) || tronco(tx, ty, tz) || blocked(tx, ty, tz)) { q += 2; break; } } if (q > mq) { mq = q; m = { x, z }; } }
    if (m) this.pos.set(m.x, heightAt(m.x, m.z), m.z);
  }
  medir() { const n = !this.K.chefe ? Math.min(3, this.G.save?.lit?.length || 0) : 0, cerco = this.camp === 'cerco', f = cerco ? 0.74 : CRESCE.hp[n], k = f / (this.fHp || 1); this.fHp = f; this.hp *= k; this.max *= k; this.forca = cerco ? 0.85 : CRESCE.dmg[n] * (this.camp === 'noite' && n ? 1.4 : 1); this.forca *= (this.peso || 1) * (n > 2 && /^r\d/.test(this.camp) ? 1.25 : 1); /* com os três fogos acesos, só os melhores ainda andam na estrada */ } // no cerco vêm em ondas, mais leves; fora dele, cada fogueira acesa traz gente mais dura
  pesar(p) { this.hp = this.max = this.max * p; this.forca *= p; this.peso = p; } // luta marcada da história: o mesmo capanga, mais duro
  rise() { this.medir();
    if (this.K.mata) { const { G } = this, chefe = this.K.chefe; if (!chefe) this.esconderijo(); this.state = 'rise'; this.t = 0; this.o.visible = true; this.yaw = Math.atan2(G.pl.pos.x - this.pos.x, G.pl.pos.z - this.pos.z); if (chefe) this.an.play('Taunt_Longer', { once: true, speed: 0.95 }); else { this.an.play('Running_C', { speed: 1 }); G.audio.noise?.(1800, 700, 0.35, 0.3); G.gritaram ??= -99; if (this.tipo && G.time - G.gritaram > 9) { G.gritaram = G.time; G.hud.legenda(TIPO[this.tipo].nome, FALAS[this.tipo][Math.random() * 3 | 0], 3); G.audio.voz?.(this.o.userData.personagem?.ficha.sexo === 'f' ? 'f' : 'm', 2, 0.8, 2); } } return; }
    this.state = 'rise'; this.t = 0; this.o.visible = true; this.yaw = Math.atan2(this.G.pl.pos.x - this.pos.x, this.G.pl.pos.z - this.pos.z); this.an.play('Spawn_Ground_Skeletons', { once: true, speed: this.kind === 'jarl' ? 1.1 : 1.6 }); this.G.audio.rise(); }
  aggro() { if (this.state === 'idle') { this.state = 'chase'; this.t = 0; } }
  stagger(s) { this.state = 'stun'; this.t = 0; this.stunFor = this.K.chefe ? s * 0.7 : s; this.an.play('Hit_B', { once: true, speed: 0.6, fade: 0.06, restart: true }); }
  // escudo erguido: só apara de frente, e quebra com insistência ou arma pesada
  apara(d, heavy, de, quebra = 1) {
    if (!this.defende || !this.alive) return false; const { G, pos } = this, p = (de?.pos ? de : G.pl).pos, a = Math.atan2(p.x - pos.x, p.z - pos.z); if (angDiff(this.yaw, a) > 1.15) return false; this.guarda -= d * quebra * (heavy ? 1.35 : 1); G.fx.spark(pos.x + Math.sin(a) * 0.6, pos.y + 1.25, pos.z + Math.cos(a) * 0.6, 14); G.audio.clang(false);
    if (this.guarda <= 0) { this.guarda = GUARDA; this.semGuarda = 5; this.defende = false; this.stagger(1.7); G.hud.pop(pos, 'Guarda quebrada!', 'parry', this.tall); G.shake(0.3); return true; }
    G.hud.pop(pos, 'Defendeu', '', this.tall); this.hp = Math.max(1, this.hp - d * 0.08); this.an.play('Block_Hit', { once: true, speed: 1.9, fade: 0.05, restart: true }); this.aparou = 0.35; const k = heavy ? 4 : 2; this.kv.set(-Math.sin(a) * k, 0, -Math.cos(a) * k); return true;
  }
  hurt(d, heavy, de, quebra) {
    if (!this.alive) return;
    if (this.apara(d, heavy, de, quebra)) return;
    if (this.K.esq && !heavy && ['chase', 'idle'].includes(this.state) && Math.random() < this.K.esq) { const { G } = this, a = Math.atan2(this.pos.x - G.pl.pos.x, this.pos.z - G.pl.pos.z) + this.side * 0.9; this.kv.set(Math.sin(a) * 9, 0, Math.cos(a) * 9); this.side *= -1; this.cd = Math.min(this.cd, 0.35); if (this.state === 'idle') G.enemies.forEach((e) => { if (e.camp === this.camp) e.aggro(); }); G.audio.whoosh(); G.hud.pop(this.pos, 'Esquivou', '', this.tall); return; }
    const { G } = this; if (this.state === 'buried' || (this.state === 'rise' && this.t < 0.5)) return; const p = (de?.pos ? de : G.pl).pos, a = Math.atan2(this.pos.x - p.x, this.pos.z - p.z); if (this.state === 'stun') d *= 1.4;
    this.hp -= d; this.flash = 1; G.hud.pop(this.pos, Math.round(d), heavy ? 'big' : '', this.tall); if (this.K.vivo) { G.fx.blood(this.pos.x, this.pos.y + 1.25, this.pos.z); G.audio.hurt(); } else G.fx.bone(this.pos.x, this.pos.y + this.tall * 0.55, this.pos.z, a, heavy ? 16 : 9);
    const kb = (heavy ? 7 : 3.5) / (this.K.chefe ? 3 : this.K.sc ** 2); this.kv.set(Math.sin(a) * kb, 0, Math.cos(a) * kb);
    if (this.hp <= 0) return this.die(); if (G.bandidos?.abalou(this)) return;
    if (this.state === 'idle') G.enemies.forEach((e) => { if (e.camp === this.camp) e.aggro(); });
    if (this.K.chefe) { if (!this.half && this.hp < this.max * 0.5) { this.half = true; this.state = 'roar'; this.t = 0; this.an.play('Taunt_Longer', { once: true, speed: 1.3 }); if (K0(this)) G.jarlRage(this); else G.chefes.furia(this); } }
    else if ((heavy ? !(this.seguidos >= 3 && G.time - this.ultimoT < 1.5) : this.state !== 'attack' && !(Math.random() < this.K.firme) && !(this.seguidos >= 2 && G.time - this.ultimoT < 1.5)) && (!de?.pos || Math.random() < 0.35)) { this.seguidos = G.time - (this.ultimoT ?? -9) < 1.5 ? (this.seguidos || 0) + 1 : 1; this.ultimoT = G.time; /* ninguém apanha para sempre sem reagir */ this.state = 'stun'; this.t = 0; this.stunFor = heavy ? 0.7 : 0.38; this.an.play('Hit_A', { once: true, speed: heavy ? 1 : 1.6, fade: 0.05, restart: true }); }
  }
  // materiais próprios, para piscar ao ser atingido; acompanham texturas, reflexos e malhas que chegam depois
  vestir() {
    { const p = this.o.userData.personagem; if (p && this.kind === 'fogo' && !p.semFusao) { p.semFusao = true; p.mostrar(); } } // a pele em brasa tem cor própria
    this.o.traverse((o) => { if (!o.isMesh || o.name === 'sombra' || this.copias.has(o.material)) return; const s = o.material; let c = this.own.get(s); if (!c) { c = s.clone(); c.onBeforeCompile = s.onBeforeCompile; c.customProgramCacheKey = s.customProgramCacheKey; if (this.kind === 'fogo' && /pele/i.test(c.name)) c.color.set('#6e1f10'); this.own.set(s, c); this.copias.add(c); if (o.name !== 'eyes') this.mats.push(c); else this.eye = c; } o.material = c; });
    for (const [s, c] of this.own) { let mudou = false; for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'envMap']) if (c[k] !== s[k]) { c[k] = s[k]; mudou = true; } if (mudou) { c.roughness = s.roughness; c.metalness = s.metalness; c.needsUpdate = true; } }
  }
  die() { if (!this.reflexo) this.G.bandidos?.caiu(this); this.hp = 0; this.alive = false; this.state = 'dead'; this.t = 0; this.an.play('Death_C_Skeletons', { once: true, speed: 1.2, fade: 0.08 }); this.eye.emissiveIntensity = 0; if (this.gid) this.G.juntos?.morreu(this.gid); this.G.onKill(this); }
  update(dt, i) {
    const { G, K, pos } = this, pl = this.escolherAlvo(dt), dx = pl.pos.x - pos.x, dz = pl.pos.z - pos.z, d = Math.hypot(dx, dz), to = Math.atan2(dx, dz); this.dist = pl === G.pl ? d : Math.hypot(G.pl.pos.x - pos.x, G.pl.pos.z - pos.z); this.t += dt; this.cd -= dt;
    if ((this.vt = (this.vt || 0) + dt) > 0.25) { this.vt = 0; this.vestir(); }
    if (this.flash > 0) { this.flash = Math.max(0, this.flash - dt * 7); this.mats.forEach((m) => m.emissive.setRGB(this.flash * 0.13, this.flash * 0.06, this.flash * 0.03)); }
    if (this.state === 'buried') { if (d < (this.camp === 'boss' ? 0 : 13) && !pl.dead && G.mode === 'play') this.rise(); return; }
    this.o.visible = this.dist < 120; if (this.dist > 70 && this.state === 'idle' && !this.invade) return;
    if (this.semGuarda > 0) this.semGuarda -= dt; if (this.aparou > 0) this.aparou -= dt; this.defende = false; if (this.guarda < GUARDA) this.guarda = Math.min(GUARDA, this.guarda + dt * 7);
    let vx = 0, vz = 0, face = null; const safe = (pl === G.pl && pl.dead) || G.mode !== 'play';
    if (this.state === 'dead') { if (this.kv.lengthSq() > 0.04 && this.t < 1.2) { walk(pos, this.kv.x * dt, this.kv.z * dt, this.rad); this.kv.multiplyScalar(Math.exp(-dt * 5)); pos.y = lerp(pos.y, heightAt(pos.x, pos.z), 1 - Math.exp(-dt * 20)); } /* o corpo vai na direção do golpe */ if (this.t > 2.8 && !K.chefe && G.mortos?.receber(this)) { this.gone = true; return; } if (this.t > 5) pos.y -= dt * 0.4; if (this.t > 8) { G.scene.remove(this.o); this.o.userData.personagem?.descartar(); this.gone = true; this.mats.forEach((m) => m.dispose()); this.eye.dispose(); } }
    else if (this.state === 'rise') { if (this.t > (K.chefe ? 3.1 : K.mata ? 0.3 : 2.1)) { this.state = 'chase'; this.t = 0; } }
    else if (this.state === 'idle') { this.an.play('Idle'); if ((d < 14 || this.invade) && !safe) G.enemies.forEach((e) => { if (e === this || (e.camp === this.camp && e.alive)) e.aggro(); }); }
    else if (this.state === 'stun') { if (this.t > this.stunFor) { this.state = 'chase'; this.cd = Math.min(this.cd, 0.5); } }
    else if (this.state === 'foge') { face = to + Math.PI + Math.sin(this.t * 0.9 + this.side) * 0.35; const s = K.sp * 1.08; vx = Math.sin(face) * s; vz = Math.cos(face) * s; this.an.play('Running_C', { speed: s / 4.2 }); if (this.t > 5 && d > 40) { this.sumir(); return; } if (this.t > 26) { this.state = 'chase'; this.t = 0; } }
    else if (this.state === 'roar') { face = to; if (this.t > 2.2) this.state = 'chase'; }
    else if (this.state === 'back') { const hd = Math.hypot(this.home.x - pos.x, this.home.z - pos.z), q = contorno(this, this.home, this.rad, dt); face = Math.atan2(q.x - pos.x, q.z - pos.z); vx = Math.sin(face) * 3; vz = Math.cos(face) * 3; this.an.play('Walking_D_Skeletons', { speed: 1.6 }); if (hd < 1.5 || this.t > 25) { this.state = 'idle'; this.hp = this.max; } else if (d < 9 && !safe) this.state = 'chase'; }
    else if (this.state === 'chase') {
      let rumo = to; if (d > K.reach + 0.4) { const q = contorno(this, pl.pos, this.rad, dt); if (q !== pl.pos) rumo = Math.atan2(q.x - pos.x, q.z - pos.z); } const livre = rumo === to; if (this.porta) { const P = this.porta, s = Math.sin(P.yaw), c = Math.cos(P.yaw), l = (q) => (q.x - P.x) * s + (q.z - P.z) * c; if (l(pos) > -0.6 && l(pl.pos) < -1) rumo = Math.atan2(P.x - s * 2.2 - pos.x, P.z - c * 2.2 - pos.z); } /* quem invade passa pelo portão */ face = rumo; const roda = !livre ? 0 : K.mata && !K.chefe && !this.invade && !this.arqueiro && d < 12 ? G.bandidos?.espalha(this, pl) || 0 : 0; if (roda) { rumo -= roda * (d > 5 ? 0.75 : 1.05); if (Math.abs(roda) > 0.2) this.side = -Math.sign(roda); } /* cada um procura um lado livre em volta do alvo */ const homeD = Math.hypot(pos.x - this.home.x, pos.z - this.home.z), gap = d - this.rad - 0.4, busy = G.enemies.reduce((n, e) => n + (e.state === 'attack' && e !== this && (e.alvo || G.pl) === pl), 0); { const m = Math.hypot(pos.x - (this.px ?? 1e9), pos.z - (this.pz ?? 1e9)); if ((this.pt = (this.pt || 0) + dt) > 0.7) { this.preso = m < 0.5 && gap > K.reach ? 1.1 : 0; if (this.preso) this.side *= Math.random() < 0.35 ? -1 : 1; this.px = pos.x; this.pz = pos.z; this.pt = 0; } this.preso = Math.max(0, (this.preso || 0) - dt); }
      if (safe || (homeD > (this.raio || 48) && this.kind !== 'jarl')) { this.state = 'back'; this.t = 0; }
      else if (gap < K.reach + (this.est.alc || 0) - 0.35 && this.cd <= 0 && (busy < 2 || K.chefe)) this.strike();
      else if (K.magia && this.cd <= 0 && gap < 17 && (this.magiaT = this.magiaT ?? 0) <= G.time) { this.magiaT = G.time + (this.half ? 6.5 : 10); this.state = 'magia'; this.t = 0; this.did = false; this.an.play('Spellcast_Raise', { once: true, fade: 0.15, speed: 1.15, restart: true }); G.audio.roar(); }
      else if (K.chefe && this.cd <= 0 && gap > 4 && gap < 9) this.strike('1H_Melee_Attack_Jump_Chop');
      else if (this.arqueiro && gap > 2.2 && gap < 24) { // mantém distância e atira quando o caminho está livre
        if (gap < 5.5 && this.cd > 0.2) { face = to + Math.PI; vx = Math.sin(face) * 3.4; vz = Math.cos(face) * 3.4; this.an.play('Running_C', { speed: 0.95 }); }
        else if (this.cd <= 0) { if (this.livreAte(pl)) { this.state = 'mira'; this.t = 0; this.did = false; this.an.play('G_ArcoPuxa', { once: true, fade: 0.15, restart: true }); } else { const a = to + this.side * 1.1; vx = Math.sin(a) * 2; vz = Math.cos(a) * 2; this.an.play('Walking_D_Skeletons', { speed: 1.5 }); if (this.t > 4) { this.t = 0; this.side *= -1; } } }
        else this.an.play('Idle');
      }
      else if (d < 8.5 && livre && !pl.so && !K.chefe && !this.arqueiro && !vez(this, pl, G)) { // ainda não é a vez dele: rodeia a meia distância, de guarda, e fecha as saídas
        const dif = gap - 2.7 - (i % 3) * 0.45, a = to + this.side * 1.57, r = clamp(dif * 1.3, -1.8, K.sp * 0.8), l = this.preso > 0 ? 2 : 1.1 + Math.abs(roda) * 1.5; face = to; vx = Math.sin(to) * r + Math.sin(a) * l; vz = Math.cos(to) * r + Math.cos(a) * l; const q = Math.hypot(vx, vz);
        this.defende = this.escudo && !(this.semGuarda > 0) && gap < 4 && q < 2.6; if (this.defende) { if (!(this.aparou > 0)) this.an.play('Blocking', { fade: 0.15 }); } else this.an.play(q > 2.8 ? 'Running_C' : 'Walking_D_Skeletons', { speed: q > 2.8 ? q / 4.2 : dif < -0.3 ? -1.2 : clamp(q, 0.8, 1.6) });
      }
      else if (gap > K.reach * 0.75 && (this.cd < 1.2 || gap > 4)) { const s = gap > 3.5 ? K.sp * (this.half ? 1.25 : 1) : K.sp * 0.6, a = rumo + Math.sin(G.time * 0.7 + i * 2) * 0.25 + (this.preso > 0 ? this.side * 1.35 : 0); vx = Math.sin(a) * s; vz = Math.cos(a) * s; this.an.play(s > 2.6 ? 'Running_C' : 'Walking_D_Skeletons', { speed: s > 2.6 ? s / 4.2 / K.sc ** 0.5 : 1.5 }); }
      else { const a = to + this.side * 1.57; this.defende = this.escudo && !(this.semGuarda > 0) && gap < 4 && this.cd > 0.18; const f = this.defende ? 0.45 : Math.abs(roda) > 0.2 ? 2 : 1; if (gap < 3.4) { vx = (Math.sin(a) * 1.1 - Math.sin(to) * 0.5) * f; vz = (Math.cos(a) * 1.1 - Math.cos(to) * 0.5) * f; } if (!this.defende) this.an.play('Walking_D_Skeletons', { speed: 1 }); else if (!(this.aparou > 0)) this.an.play('Blocking', { fade: 0.15 }); }
    } else if (this.state === 'mira') {
      face = to; if (!this.did && this.t > 1.05) { this.did = true; this.an.play('G_ArcoSolta', { once: true, fade: 0.04, restart: true }); this.soltarFlecha(pl); } if (this.t > 1.55) { this.state = 'chase'; this.t = 0; this.cd = 1.5 + Math.random() * 1.5; }
    } else if (this.state === 'magia') {
      face = to; this.eye.emissiveIntensity = 5 + this.t * 12; if (!this.did && this.t > 0.7) { this.did = true; G.chefes.magia(this); } if (this.t > 1.75) { this.state = 'chase'; this.cd = 0.7; this.eye.emissiveIntensity = 5; }
    } else if (this.state === 'attack') {
      const a = this.an.t, hit = EATK[this.atk], tell = this.t < this.wind; // recuo telegrafado e depois o golpe
      this.an.cur.timeScale = tell ? 0.42 * this.spd : this.spd; this.eye.emissiveIntensity = tell ? 5 + this.t / this.wind * 16 : 5;
      if (tell) face = to; else if (a < hit) { const s = this.jump ? clamp(this.jump * 2.2, 3, 13) : 3.2; if (d > 1.1 + this.rad) { vx = Math.sin(this.yaw) * s; vz = Math.cos(this.yaw) * s; } }
      if (!this.did && a >= hit) {
        this.did = true; const slam = this.jump || this.atk.includes('Spin'), R = slam ? 3.9 : K.reach + (this.est.alc || 0) + 0.5, ok = d - this.rad - 0.4 < R && Math.abs(pl.pos.y - pos.y) < (slam ? 0.9 : 1.8) && (slam || angDiff(this.yaw, to) < (this.atk.includes('Stab') ? 0.6 : 0.95)) && (pl !== G.pl || !muro(pos, pl.pos));
        if (slam) { G.fx.ring(pos.x, pos.y, pos.z, R); G.shake(0.6); G.audio.slam(); } else G.audio.swing(this.kind !== 'minion');
        if (ok) { const tras = K.costas && angDiff(pl.yaw ?? 0, Math.atan2(pos.x - pl.pos.x, pos.z - pl.pos.z)) > 2 ? K.costas : 1, h = pl.hurt(K.dmg * this.forca * (slam ? 1.25 : 1) * tras, this, slam || K.chefe || tras > 1); if (h === 'hit' && this.tipo === 'ladrao' && pl === G.pl) this.furtar(); } if (slam) for (const a of G.alvos || G.bandoVivo || []) if (a !== pl && !a.so && Math.hypot(a.pos.x - pos.x, a.pos.z - pos.z) < R) a.hurt(K.dmg, this, true);
      }
      if (this.state === 'attack' && a > 0.93) { this.state = 'chase'; this.cd = K.chefe ? (this.half ? 0.55 : 1.1) + Math.random() * 0.6 : (K.cd || 1.5) + Math.random() * 1.4; this.side *= -1; this.eye.emissiveIntensity = 5; bateu(this, G); }
    }
    if (this.alive) {
      for (const e of G.enemies) if (e !== this && e.alive && e.state !== 'buried') { const ex = pos.x - e.pos.x, ez = pos.z - e.pos.z, q = Math.hypot(ex, ez), m = this.rad + e.rad + 0.35; if (q < m && q > 0.01) { vx += ex / q * (m - q) * 7; vz += ez / q * (m - q) * 7; } }
      if (this.state !== 'rise') { const m = this.rad + 0.42; if (d < m && d > 0.01 && pl.state !== 'dodge') { pos.x -= dx / d * (m - d); pos.z -= dz / d * (m - d); } walk(pos, (vx + this.kv.x) * dt, (vz + this.kv.z) * dt, this.rad); }
      this.kv.multiplyScalar(Math.exp(-dt * 7)); pos.y = lerp(pos.y, heightAt(pos.x, pos.z), 1 - Math.exp(-dt * 20));
      if (face !== null) this.yaw = turn(this.yaw, face, 1 - Math.exp(-dt * 8));
    }
    this.o.rotation.y = this.yaw; const pp = this.o.userData.personagem; if (this.alive) pp?.recolher(this.state === 'idle'); const ch = pp && this.dist < 26 ? pp.chao : null; ch?.antes(); this.an.mx.update(dt); ch?.depois(dt, pos, this.yaw, !this.alive ? 'chao' : this.state !== 'rise' && !this.jump ? 'pe' : null);
  }
  furtar() { // mete a mão na bolsa e corre; quem alcança pega de volta
    const { G } = this, b = G.mundo?.bolsa; if (!b || this.saque || b.ouro < 12 || Math.random() > 0.5 || G.pl.dead || G.time - (G.furtoT ?? -99) < 45) return; G.furtoT = G.time; const o = Math.min(40, Math.max(5, Math.round(b.ouro * (0.06 + Math.random() * 0.08)))); this.saque = o; b.ouro -= o; this.state = 'foge'; this.t = 0; G.audio.moeda?.(); G.hud.pop(G.pl.pos, `−${o} ouro`, 'big', 2.4); G.hud.nota('Um ladrão levou parte do seu ouro. Alcance-o para pegar de volta', false); G.hud.legenda(TIPO.ladrao.nome, FALAS.roubou[Math.random() * 3 | 0], 2.5);
  }
  sumir() { const { G } = this; if (this.gid) G.juntos?.morreu(this.gid); this.alive = false; G.scene.remove(this.o); this.o.userData.personagem?.descartar(); this.gone = true; this.mats.forEach((m) => m.dispose()); this.eye.dispose(); }
  livreAte(pl) { const { pos } = this, d = Math.hypot(pl.pos.x - pos.x, pl.pos.z - pos.z); for (let s = 1.5; s < d - 1; s += 1.2) { const k = s / d, x = lerp(pos.x, pl.pos.x, k), z = lerp(pos.z, pl.pos.z, k), y = lerp(pos.y, pl.pos.y, k) + 1.45; if (y < heightAt(x, z) + 0.15 || tronco(x, y, z)) return false; } return true; }
  soltarFlecha(pl) { // na direção de quem corre, com erro que cresce com a distância
    const { G, pos } = this, v = 27, d = Math.hypot(pl.pos.x - pos.x, pl.pos.z - pos.z), t = d / v, e = 0.12 + d * 0.022, V = pl.v || { x: 0, z: 0 }, de = { x: pos.x + Math.sin(this.yaw) * 0.6, y: pos.y + 1.5, z: pos.z + Math.cos(this.yaw) * 0.6 }, r = () => (Math.random() - 0.5) * 2 * e, meu = pl === G.pl; G.audio.corda(); G.flechas.atirar(de, mirar(de, { x: pl.pos.x + V.x * t * 0.7 + r(), y: pl.pos.y + 1.15 + r() * 0.5, z: pl.pos.z + V.z * t * 0.7 + r() }, v), { dono: meu ? 'pirata' : 'cena', dano: this.K.dmg * this.forca * 0.95 }); if (!meu && Math.random() < 0.55) setTimeout(() => { if (this.alive && pl.alive) pl.hurt(this.K.dmg * 0.8, this, false); }, t * 1000);
  }
  strike(force) {
    const L = this.K.chefe ? ['1H_Melee_Attack_Slice_Horizontal', '1H_Melee_Attack_Chop', ...(this.half ? ['2H_Melee_Attack_Spin'] : [])] : this.est.L.filter((n) => this.an.a[n]);
    this.atk = force || L[Math.floor(Math.random() * L.length)]; this.jump = force ? this.dist : 0; this.state = 'attack'; this.t = 0; this.did = false; this.wind = this.K.tell * (this.est.tell || 1) * (this.half ? 0.8 : 1); this.spd = this.K.chefe ? 1.05 : 1.2;
    this.an.play(this.atk, { once: true, fade: 0.12, restart: true });
  }
}
