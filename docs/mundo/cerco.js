// Ataques aos reinos: trombetas, três ondas pela estrada, casas em chamas, guardas e milícia na defesa. Quem está longe recebe a notícia e pode navegar para ajudar.
import { Raycaster, Vector3 } from 'three';
import { soloAt, heightAt, blocked } from '../world.js';
import { Draugr } from '../actors.js'; import { etiquetaMorto } from './noite.js';
const R = Math.random, rr = (a, b) => a + R() * (b - a), sort = (l) => l[(R() * l.length) | 0], dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const NOMER = { hrafnvik: 'Hrafnvik', skogar: 'Skógarheim', vetrheim: 'Vetrheim', galdrheim: 'Galdrheim', eldmark: 'Eldmark' };
const CLAS = ['o clã da Serpente Negra', 'os Queima-Vilas', 'os filhos de Drakmar', 'o clã do Lobo Magro'];
const GRITA = { aviso: ['Às armas! Às armas!', 'Escudos no portão! Eles estão vindo!', 'Mulheres e crianças para dentro! Quem segura um machado, comigo!'], luta: ['Segurem a linha!', 'Por {r}!', 'Nem um passo atrás!', 'Empurrem de volta!'], onda: ['Tem mais vindo pela estrada!', 'Respirem. Eles não acabaram.'], fogo: ['A casa está queimando! Água!', 'Fogo! Tragam baldes!'], vence: ['{r} está de pé!', 'Corram! Contem aos seus o que viram aqui!', 'Vitória! Vitória!'], chefe: ['Queimem tudo! O ouro é nosso!', 'Quero a cabeça de quem está no trono!'] };
const POR_DIA = 3, ESPERA = 2 * 3600e3;
const CHAMAS = [[0, 0.6, true, 2.1], [2.1, 1.4, true, 1.7], [-1.7, 0.6, true, 1.8], [0.9, 3, false, 1.7], [0, -2.15, false, 1.3]]; // lugar de cada chama: para o lado, para dentro, se faz fumaça, tamanho
const GENTE = ['viloes-18', 'viloes-11', 'viloes-03', 'viloes-22', 'viloes-26'], CHEFE = 'viloes-12', ALCANCE = 125;

class Defensor { // um guarda visto pelos inimigos: tem posição, vida e reage ao golpe
  constructor(v, n) { Object.assign(this, { v, n, rad: 0.42, tall: 1.9, guarda: true }); this.v0 = { x: 0, z: 0 }; }
  get pos() { return this.n; } get alive() { return this.n.fase !== 'caido' && !this.n.oculto; } get state() { return this.alive ? 'move' : 'caido'; }
  hurt(d, de) {
    const { v, n } = this, G = v.G; if (!this.alive) return; const perto = dist(n, G.pl.pos) < 32; if (R() < 0.28) { if (perto) { G.audio.clang(false); G.fx.spark(n.x + Math.sin(n.yaw) * 0.5, n.y + 1.25, n.z + Math.cos(n.yaw) * 0.5, 9); } return; } n.hp -= d * (n.milicia ? 1.15 : 0.85); if (perto) { G.fx.blood(n.x, n.y + 1.3, n.z); G.audio.hurt(); } if (de?.pos) { const a = Math.atan2(n.x - de.pos.x, n.z - de.pos.z); n.ex = Math.sin(a) * 1.8; n.ez = Math.cos(a) * 1.8; }
    if (n.hp <= 0) { v.soltar(n); n.fase = 'caido'; n.ate = v.t + (G.cerco.ativo ? 34 : 16); n.clip = ''; n.g = null; n.golpeT = 0; } else if (R() < 0.35) v.gesto(n, 'tonto');
  }
}
class Alvo { // a porta de uma casa: aguenta alguns golpes e depois pega fogo
  constructor(C, c) { const x = c.x, z = c.z; Object.assign(this, { C, c, hp: 95, y: [], alive: true, state: 'casa', rad: 0.6, tall: 2, so: 'cerco', peso: 15, pos: { x, y: heightAt(x, z), z } }); }
  hurt(d, de) { if (!this.alive) return; this.hp -= d * (de?.tocha ? 2.2 : 1); const G = this.C.G; if (dist(this.pos, G.pl.pos) < 40) { G.audio.madeira?.(0.5); G.fx.dust(this.pos.x, this.pos.y + 0.6, this.pos.z, 5); } if (this.hp <= 0) { this.alive = false; this.C.incendiar(this); } }
}

export class Cerco {
  constructor(G, M, touch) { Object.assign(this, { G, M, touch, defesa: [], ativo: null, longe: null, fogos: [], t: 0 }); G.cerco = this; }
  get b() { const b = this.M.bolsa; return b.cercos ||= { prox: 420, venc: 0, saque: {} }; }
  em(v) { return !!this.ativo && this.ativo.v === v; }
  // no máximo 3 ataques por dia de verdade (vira à meia-noite do aparelho), com pelo menos 2 horas entre um e outro
  pode() { const b = this.b, t = Date.now(); if (b.dia !== new Date().toDateString()) { b.dia = new Date().toDateString(); b.hoje = 0; } if (b.ult > t) b.ult = t; return b.hoje < POR_DIA && t - (b.ult || 0) > ESPERA; }
  contar() { const b = this.b; this.pode(); b.hoje++; b.ult = Date.now(); b.prox = this.G.save.time + 420; this.M.keep(); }
  vira(r) { return !this.ativo && this.pode() && this.b.prox - this.G.save.time < 150 && r === this.M.casa; }
  saqueado(r) { return (this.b.saque[r] || 0) > this.G.save.time; }
  // ---------- começo ----------
  calmo() { const { G, M } = this, v = G.vila; return G.mode === 'play' && v?.r && v.npcs.length && !G.pl.dead && !G.alem && !v.papo && !v.fes && !v.crime.n && v.alarme < v.t && !G.lacos.golpe && !G.lacos.ladrao && !M.caindo && !G.historia?.quieto && !G.lendas.cena && !G.boss && !G.frota.piratas.some((p) => !p.afundando) && !G.enemies.some((e) => e.alive && e.dist < 30 && !['buried', 'idle', 'dead'].includes(e.state)); }
  tentar() {
    const { G, M } = this, s = G.save, b = this.b; if (s.time < b.prox || this.ativo || this.longe || !this.pode()) return; if (!this.calmo()) return; const v = G.vila, terra = !M.noMar() && !G.bar?.aqui(G.pl.pos, 90), perto = terra && dist(G.pl.pos, v.centro) < 200 && (v.pronta || v.r.id === 'hrafnvik'), outros = G.reinos.filter((r) => r.id !== v.r.id);
    if (perto && (R() < 0.72 || b.venc === 0)) { if (this.deAmigo(v)) return; this.contar(); this.iniciar(v); return; }
    const r = sort(outros); this.longe = { r: r.id, ate: s.time + 330, noite: null }; this.contar(); G.audio.horn(); G.hud.toast(`${r.nome} está sob ataque!`, 'Um corvo trouxe a notícia. Navegue até lá para defender o reino', 6); M.keep();
  }
  rumo(v) { // por qual portão eles vêm e onde se juntam antes de avançar
    const { G } = this, L = v.r.portoes || [], X = G.lida.mapa(v), op = []; for (const q of L) { if (v.r.id === 'hrafnvik' && !q.main && Math.abs(q.x) > 20) continue; let m = null, md = 1e9; for (const k in X) { const l = X[k]; let i = 0, d = 1e9; l.forEach((p, j) => { const e = dist(p, q); if (e < d) { d = e; i = j; } }); if (d < md) { md = d; m = [l, i]; } } const fora = (d) => ({ x: q.x + Math.sin(q.yaw) * d, z: q.z + Math.cos(q.yaw) * d }); let p = null; if (m && md < 22) for (const min of [24, 15, 9]) { for (const s of m[0].slice(m[1])) if (dist(s, q) > min && dist(s, v.centro) > dist(q, v.centro) + 6 && dist(s, q) < 60 && soloAt(s.x, s.z) > 0.7) { p = s; break; } if (p) break; } for (let d = 30; !p && d > 7; d -= 2) { const s = fora(d); if (soloAt(s.x, s.z) > 1 && !blocked(s.x, heightAt(s.x, s.z) + 1, s.z)) p = s; } if (p) op.push({ q, p, w: q.main ? 1 : 1.6 }); }
    if (!op.length) { const e = v.r.porto.entrada; return { q: { ...e, yaw: 0, vao: 3 }, p: e }; } let x = R() * op.reduce((s, o) => s + o.w, 0); for (const o of op) if ((x -= o.w) <= 0) return o; return op[0];
  }
  iniciar(v, seg) {
    const { G } = this, noite = (G.hora || 0) > 2.3, { q, p } = this.rumo(v), d = dist(G.pl.pos, v.centro), casas = v.L.casas.filter((c) => dist(c, v.centro) < 60).sort((a, b) => dist(a, q) - dist(b, q)).slice(0, 7), n = this.touch ? [3, 4, 4] : [4, 5, 6];
    const C = this.ativo = { v, r: v.r.id, q, p, noite, cla: noite ? 'os mortos' : sort(CLAS), fase: 'aviso', ate: G.time + (seg || (d > 70 ? 32 : 17)), onda: 0, fila: [], n, casas: casas.map((c) => new Alvo(this, c)), queimou: 0, ini: G.time, meus: 0, conta: 0, nasceT: 0, gritoT: 0, limite: v.r.cidade?.burgo ? 5 : 4 };
    v.fecharPapo?.(); v.alarme = v.t + 8; G.audio.horn(); setTimeout(() => G.audio.horn(), 1500); setTimeout(() => G.audio.horn(), 3000); G.shake(0.2); G.hud.toast(`Ataque a ${NOMER[C.r]}!`, noite ? 'Os mortos marcham pela estrada. Corra para o portão' : `${C.cla[0].toUpperCase() + C.cla.slice(1)} vêm pela estrada. Corra para o portão`, 5.5);
    for (const o of v.npcs) if (!o.guarda && !o.oculto && !o.campo && !o.cacador && o.fase !== 'caido') { if (o.livre || o.passa === 'ronda' || (o.passa === 'acompanha' && o.escoltaC)) { o.guarda = o.milicia = true; v.soltar(o); o.plano = null; o.fase = 'livre'; } else v.depois(R() * 2.2, () => { if (this.ativo === C && !o.guarda && !o.oculto && o.fase !== 'caido') v.fugir(o, p); }); } G.lacos.pronto(...GENTE, CHEFE); this.grita('aviso', 1);
  }
  grita(k, forca) { const C = this.ativo, v = C?.v || this.G.vila, G = this.G; if (!v || (!forca && G.time < (C?.gritoT || 0))) return; if (C) C.gritoT = G.time + rr(4, 8); const n = v.npcs.filter((o) => o.guarda && !o.oculto && o.fase !== 'caido').sort((a, b) => dist(a, G.pl.pos) - dist(b, G.pl.pos))[0]; if (n) v.dizer(n, sort(GRITA[k]).replaceAll('{r}', NOMER[v.r.id]), { prio: 3, humor: k === 'vence' ? 1 : -0.8 }); }
  // ---------- onde os guardas esperam ----------
  reuniao(v, n) { const C = this.ativo; if (!C || C.v !== v || C.fase === 'fim') return null; const L = v.npcs.filter((o) => o.guarda && o.fase !== 'caido' && !o.oculto && !(o.escolta && o.fase === 'segue')), i = L.indexOf(n), k = (i % 5) - 2, f = (i / 5) | 0, s = Math.sin(C.q.yaw), c = Math.cos(C.q.yaw), a = k * 1.5, b = -5.5 - f * 1.7; return { x: C.q.x + c * a + s * b, z: C.q.z - s * a + c * b, olha: C.p }; }
  // ---------- ondas ----------
  soltarOnda() {
    const C = this.ativo, { G } = this, i = C.onda++, n = C.n[Math.min(i, 2)] + Math.min(2, (G.bandoVivo?.length || 0) >> 1) + Math.min(2, this.b.venc >> 1) + (C.v.npcs.filter((o) => o.guarda).length > 11 ? 1 : 0), ultima = C.onda === 3; C.fila = Array.from({ length: n }, (_, k) => C.noite ? (k % 3 === 2 || (ultima && k < 2) ? 'warrior' : 'minion') : 'pirata'); if (ultima) C.fila.splice(1, 0, C.noite ? 'warrior' : 'capitao'); C.fase = 'luta'; C.nasceT = 0; C.ondaIni = G.time;
    G.audio.horn(); if (i) { G.hud.toast(ultima ? 'Última onda' : 'Outra onda', ultima ? (C.noite ? 'Os mais antigos vieram' : 'O chefe deles veio junto') : 'Eles não desistiram', 3); this.grita('onda', 1); } if (ultima && !C.noite) setTimeout(() => G.hud.legenda('Chefe do clã', sort(GRITA.chefe), 3.5), 1800);
  }
  nascer(kind) {
    const C = this.ativo, { G } = this, cheio = C.noite || !this.M.fab; for (let k = 0; k < 40; k++) { const a = R() * 6.28, d = rr(0, 5.5), x = C.p.x + Math.sin(a) * d, z = C.p.z + Math.cos(a) * d; if (heightAt(x, z) < 0.6 || blocked(x, heightAt(x, z) + 1, z) || G.enemies.some((e) => e.alive && dist(e.pos, { x, z }) < 1.3)) continue; let e;
      if (cheio) { e = new Draugr(G.models, G, kind === 'pirata' ? 'minion' : kind === 'capitao' ? 'warrior' : kind, x, z, 'cerco', true); e.gid = etiquetaMorto(); G.enemies.push(e); e.rise(); } else { const id = kind === 'capitao' ? CHEFE : sort(GENTE.filter((i) => G.lacos.pronto(i))) || GENTE[0]; if (!G.lacos.pronto(id)) return false; e = G.lacos.inimigo(id, kind, x, z, 'cerco'); e.state = 'chase'; }
      e.home = { x: C.v.centro.x, z: C.v.centro.z }; e.raio = ALCANCE; e.invade = true; if (C.q.vao) e.porta = C.q; if (kind !== 'capitao' && ++C.conta % 3 === 0) { e.tocha = true; } return e; } return null;
  }
  vivos() { return this.G.enemies.filter((e) => e.alive && e.camp === 'cerco').length; }
  caiu(e) { const C = this.ativo; if (C && !e.porGuarda) C.meus++; }
  zerar() { const C = this.ativo; this.ativo = null; this.longe = null; if (C) for (const o of C.v.npcs) if (o.milicia) o.milicia = o.guarda = false; for (const F of [...this.fogos]) this.apagarFogo(F); }
  // ---------- fogo nas casas ----------
  incendiar(a) {
    const C = this.ativo, { G } = this, W = G.world, c = a.c, s = Math.sin(c.yaw), k = Math.cos(c.yaw); if (C) C.queimou++; const x = c.x + s * 1.9, z = c.z + k * 1.9, F = { a, L: [], S: [], v: C?.v, r: C?.r, x: c.x, z: c.z }, chao = soloAt(c.x, c.z);
    CHAMAS.forEach(([u, w, big, t], i) => { const px = x + k * u + s * w, pz = z - s * u + k * w, porta = w < -1, y = porta ? chao + 2.2 : a.y[i] ?? this.telhado(px, pz, chao), f = { x: px, z: pz, y, big, s: t, lit: true, casa: true }; F.L.push(f); W.fires.push(f); if (big) { const q = { x: px, z: pz, y: y + 0.8, q: 0.85, v: 6, s: 1.4, a: 0.45, sobe: 2, longe: 260, cor: [0.13, 0.115, 0.11] }; F.S.push(q); W.fumos.push(q); } });
    this.fogos.push(F); if (dist(c, G.pl.pos) < 70) G.shake(0.3); G.audio.slam?.(); G.hud.nota(C ? `Casa em chamas: ${C.queimou} de ${C.limite}` : 'Casa em chamas', false); if (C) this.grita('fogo', 1);
  }
  telhado(x, z, chao) { // altura de cima da casa naquele ponto
    const R0 = this.raio ||= new Raycaster(), L = []; R0.set(new Vector3(x, chao + 16, z), new Vector3(0, -1, 0)); R0.far = 14.8; const perto = (o) => { if (!o.visible || o.isInstancedMesh || o.isSkinnedMesh || o.isPoints || o.isSprite) return; if (o.isMesh && o.geometry?.attributes.position) { const n = L.length; o.raycast(R0, L); if (L.length > n && !o.geometry.index && o.material?.transparent) L.length = n; } for (const q of o.children) perto(q); }; perto(this.G.scene); L.sort((a, b) => a.distance - b.distance); const y = L[0]?.point.y; return y > chao + 1.5 && y < chao + 11 ? y - 0.1 : chao + 4.2;
  }
  apagarFogo(F, eu) { const { G } = this, W = G.world; W.fires = W.fires.filter((f) => !F.L.includes(f)); W.fumos = W.fumos.filter((f) => !F.S.includes(f)); this.fogos = this.fogos.filter((x) => x !== F); if (eu) { G.pl.gesto?.('colhe', Math.atan2(F.a.pos.x - G.pl.pos.x, F.a.pos.z - G.pl.pos.z)); G.fx.splash?.(F.x, heightAt(F.x, F.z) + 1, F.z); for (let i = 0; i < 3; i++) G.fx.dust(F.x, heightAt(F.x, F.z) + 1 + i * 0.5, F.z, 9); G.hud.nota('Você apagou o fogo', true); F.v?.honra(3); this.fama(F.r, 4); if (this.ativo) this.ativo.queimou = Math.max(0, this.ativo.queimou - 1); } }
  fama(r, d) { const f = this.M.bolsa.fama; f[r] = Math.max(-100, Math.min(100, (f[r] || 0) + d)); }
  asks() { const p = this.G.pl.pos, F = this.fogos.find((f) => dist(f, p) < 3.4); return F ? { t: 'Apagar o fogo', f: () => this.apagarFogo(F, true) } : null; }
  // ---------- fim ----------
  acabar(como) { // vitoria, saque, fuga
    const C = this.ativo, { G, M } = this; if (!C) return; const v = C.v, r = C.r, b = this.b, nome = NOMER[r]; this.ativo = null; for (const o of v.npcs) if (o.milicia) { o.milicia = o.guarda = false; if (o.fase === 'lei') { o.fase = 'livre'; o.ate = 0; } }
    if (como !== 'vitoria') for (const e of G.enemies) if (e.camp === 'cerco' && !e.reflexo && e.alive) { if (e.gid) G.juntos?.morreu(e.gid); if (dist(e.pos, G.pl.pos) < 40) G.fx.dust(e.pos.x, e.pos.y, e.pos.z, 12); G.lacos.sumir(e); } G.enemies = G.enemies.filter((e) => !e.gone); setTimeout(() => { for (const F of [...this.fogos]) if (F.r === r) this.apagarFogo(F); }, 45000);
    if (como === 'vitoria') {
      b.venc++; b.saque[r] = 0; G.audio.horn(); const inteiras = C.queimou === 0, o = 60 + C.meus * 12 + (inteiras ? 50 : 0) + Math.min(60, b.venc * 6); G.hud.toast(`${nome} resistiu!`, inteiras ? 'Nenhuma casa queimou' : `${C.queimou} ${C.queimou > 1 ? 'casas arderam' : 'casa ardeu'}, mas o reino está de pé`, 5); v.alarme = v.t; for (const n of v.npcs) { if (n.fase === 'foge') { n.fase = 'livre'; n.ate = v.t + rr(1, 5); } if (n.guarda && n.fase !== 'caido') { v.gesto(n, 'festeja'); n.humor = 1; n.humorAte = v.t + 5; } if (dist(n, G.pl.pos) < 40) v.marcar(n, 6); } G.pl.gesto?.('festeja', G.pl.yaw); this.fim = C; this.grita('vence', 1);
      if (C.meus) { this.fama(r, 14); v.honra(8); setTimeout(() => M.ganhar(o, `${nome} paga a quem defende os seus`), 4200); } G.lacos.comemorar('cerco', r); G.lacos.feito('salvou', v.npcs.find((n) => n.rei) || v.npcs[0]);
    } else if (como === 'saque') { b.saque[r] = G.save.time + 600; this.fama(r, -4); G.audio.horn(); G.hud.toast(`${nome} foi saqueado`, 'Eles levaram o que puderam. Tudo vai custar mais caro por um tempo', 6); }
    else this.desfecho(r, 0.65); M.keep();
  }
  desfecho(r, chance) { const { G } = this, nome = NOMER[r]; if (R() < chance) G.hud.toast(`${nome} resistiu`, 'Os guardas seguraram o portão sem você', 4.5); else { this.b.saque[r] = G.save.time + 600; G.hud.toast(`${nome} foi saqueado`, 'Os preços subiram por lá', 4.5); } }
  // ---------- quem joga junto: o ataque de um amigo no mesmo reino é o mesmo ataque ----------
  deAmigo(v) { return [...(this.G.juntos?.amigos.values() || [])].find((a) => a.aqui && a.cerco?.[0] === v?.r?.id && dist(a.pos, v.centro) < 260); }
  retrato() { const C = this.ativo; return C && !C.alheio && dist(this.G.pl.pos, C.v.centro) < 200 ? [C.r, C.onda, this.vivos(), Math.round(C.q.x * 10) / 10, Math.round(C.q.z * 10) / 10, Math.round(C.p.x * 10) / 10, Math.round(C.p.z * 10) / 10] : null; }
  seguirAmigo() { // sem ondas próprias: só alarme, guardas e recompensa
    const { G } = this, v = G.vila, a = v?.npcs.length && !G.alem ? this.deAmigo(v) : null, C = this.ativo;
    if (a && C && !C.alheio && a.peer < (G.juntos.eu || '~')) { for (const e of G.enemies) if (e.camp === 'cerco' && !e.reflexo) G.lacos.sumir(e); G.enemies = G.enemies.filter((e) => !e.gone); C.alheio = a.peer; C.fila = []; }
    if (a && !this.ativo) { const [, , , qx, qz, px, pz] = a.cerco, q = (v.r.portoes || []).find((x) => dist(x, { x: qx, z: qz }) < 3); if (!q) return; this.iniciar(v, 1); const N = this.ativo; Object.assign(N, { alheio: a.peer, q, p: { x: px, z: pz }, casas: [] }); this.contar(); }
    const N = this.ativo; if (N?.alheio) { if (a) { N.some = 0; N.onda = Math.max(1, a.cerco[1]); N.nv = a.cerco[2]; N.fase = 'luta'; if (G.enemies.some((e) => e.reflexo && e.meu)) N.meus = Math.max(1, N.meus); } else if ((N.some = (N.some || 0) + 1) > 6) this.acabar(N.onda >= 3 ? 'vitoria' : 'fuga'); }
  }
  // ---------- objetivo, bússola e mapa ----------
  meta() { const C = this.ativo, { G } = this; if (C && dist(G.pl.pos, C.v.centro) < 230) { if (C.fase === 'aviso') return [`Defenda ${NOMER[C.r]}`, `Eles chegam em ${Math.max(0, Math.ceil(C.ate - G.time))} s. Vá para o portão`]; const n = C.alheio ? C.nv : this.vivos() + C.fila.length, g = C.v.npcs.filter((o) => o.guarda && !o.oculto && o.fase !== 'caido').length; return [`Defenda ${NOMER[C.r]}, onda ${C.onda} de 3`, `${n} ${n === 1 ? 'inimigo' : 'inimigos'}, ${g} ${g === 1 ? 'defensor' : 'defensores'} de pé${C.queimou ? `, ${C.queimou} de ${C.limite} casas em chamas` : ''}`]; } return null; }
  destino() { const C = this.ativo; if (!C || this.G.alem || this.M.noMar()) return null; if (C.fase === 'aviso') return C.q; const p = this.G.pl.pos, e = this.G.enemies.filter((x) => x.alive && x.camp === 'cerco').sort((a, b) => a.dist - b.dist)[0]; return e && e.dist > 14 ? { x: e.pos.x, z: e.pos.z } : e || dist(C.q, p) < 12 ? null : C.q; }
  noMapa(ponto) { const L = this.longe, r = L && this.G.reinos.find((q) => q.id === L.r), C = this.ativo; if (r) ponto(r.V.x, r.V.z, '#b3261e', 'Sob ataque', 9); if (C) ponto(C.q.x, C.q.z, '#b3261e', 'Ataque', 8); }
  // ---------- quadro ----------
  recrutar() { // guardas em luta viram alvo; longe do perigo a lista fica vazia
    const { G } = this, v = G.vila, L = []; if (v?.npcs.length && G.enemies.some((e) => e.alive && !e.reflexo && !['buried', 'idle'].includes(e.state))) for (const n of v.npcs) if (n.guarda && !n.oculto && n.fase === 'lei' && !v.crime.n) L.push(n.def ||= new Defensor(v, n)); if (this.ativo && !this.ativo.alheio) for (const a of this.ativo.casas) if (a.alive) L.push(a); this.defesa = L;
  }
  atualizar(dt) {
    const { G, M } = this; if (G.mode !== 'play') return; if ((this.t += dt) > 0.4) { this.t = 0; this.recrutar(); this.seguirAmigo(); this.tentar(); this.distante(); } const C = this.ativo; if (!C) return; const v = C.v, t = G.time, pl = G.pl;
    if (G.vila !== v || G.alem || M.caindo || dist(pl.pos, v.centro) > 270) return this.acabar('fuga'); if (pl.dead) { if (!C.caiu) { C.caiu = t; } if (t - C.caiu > 3) return this.acabar('fuga'); return; }
    v.alarme = Math.max(v.alarme, v.t + 4); if (t > (C.fogeT || 0)) { C.fogeT = t + 7; for (const o of v.npcs) if (!o.guarda && !o.oculto && !o.campo && !o.cacador && ['posto', 'indo', 'livre'].includes(o.fase)) v.depois(R() * 3, () => { if (this.ativo === C && !o.guarda && !o.oculto && ['posto', 'indo', 'livre'].includes(o.fase)) v.fugir(o, C.p); }); } if (C.alheio) return;
    if ((C.medeT = (C.medeT || 0) - dt) < 0) { C.medeT = 0.2; const a = C.casas.find((q) => q.y.length < CHAMAS.length - 1); if (a) { const [u, w] = CHAMAS[a.y.length], c = a.c, S = Math.sin(c.yaw), K = Math.cos(c.yaw); a.y.push(this.telhado(c.x + S * (1.9 + w) + K * u, c.z + K * (1.9 + w) - S * u, soloAt(c.x, c.z))); } } // mede um telhado por vez, para não travar
    if (C.fase === 'aviso') { if (t > C.ate) this.soltarOnda(); return; }
    if (C.fase === 'luta') { const n = this.vivos(), max = this.touch ? 4 : 6; if (C.fila.length && n < max && (C.nasceT -= dt) < 0) { const e = this.nascer(C.fila[0]); C.nasceT = 0.55; if (e || e === null) C.fila.shift(); else if (t - C.ondaIni > 20) C.noite = true; } if (n) this.grita('luta'); if (C.queimou >= C.limite) return this.acabar('saque'); if (t - C.ini > 420) return this.acabar('vitoria'); if (!n && !C.fila.length) { if (C.onda >= 3) return this.acabar('vitoria'); C.fase = 'pausa'; C.ate = t + 9; for (const o of v.npcs) if (o.guarda && o.fase === 'caido') o.ate = Math.min(o.ate, v.t + 4); } return; }
    if (C.fase === 'pausa' && t > C.ate) this.soltarOnda();
  }
  distante() { const L = this.longe, { G, M } = this, v = G.vila; if (!L || this.ativo) return; if (v?.r?.id === L.r && !M.noMar() && (v.pronta || L.r === 'hrafnvik') && dist(G.pl.pos, v.centro) < 200 && this.calmo()) { this.longe = null; if (!this.deAmigo(v)) this.iniciar(v, 9); return; } if (G.save.time > L.ate) { this.longe = null; this.desfecho(L.r, 0.55); M.keep(); } }
}
