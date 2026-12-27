// A história do jogador: a chegada na praia (que ensina a andar, lutar, falar e navegar) e quatro caminhos livres que se cruzam.
import { fora } from './foras.js'; import { Draugr } from '../actors.js';
import { heightAt } from '../world.js';
import { ITENS } from './arsenal.js';
import { PRAIA, PERGUNTA, VOLTA, CAMINHOS, CENAS, FINS, DICAS } from '../vila/falas-historia.js';
const R = Math.random, sort = (l) => l[(R() * l.length) | 0], dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rumo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), lim = (v, a, b) => Math.max(a, Math.min(b, v)), CASA = { hrafnvik: 'Hrafnvik', skogar: 'Skógarheim', vetrheim: 'Vetrheim', galdrheim: 'Galdrheim', eldmark: 'Eldmark' };
export class Historia {
  constructor(G, M) { Object.assign(this, { G, M, t: 0, segT: 0 }); G.historia = this; }
  get h() { const b = this.M.bolsa; return b.hist ||= { cena: this.G.save.time > 90 || this.G.save.lit.length ? 'velho' : 'praia', marcas: {}, ecos: [], fins: [] }; }
  get C() { return CENAS[this.h.cena]; }
  get quieto() { return ['praia', 'mortos', 'chama'].includes(this.h.cena); } // sem furto nem briga durante a chegada
  recomecar() { this.alvo = null; this.t = 0; this.mortos = null; this.briga = null; this.disse = false; this.chamou = 0; if (['mortos', 'chama'].includes(this.h.cena)) this.h.cena = this.h.cena === 'chama' ? 'chama' : 'praia'; }
  dica(k, s = 6) { const [a, b] = DICAS[k + (this.G.touch ? '' : 'T')]; this.G.hud.toast(a, b, s); }
  ir(k) { const h = this.h; h.cena = k; h.ini = null; this.t = 0; this.alvo = null; this.briga = null; this.disse = false; const c = CENAS[k]; if (c) { this.G.audio.horn(); setTimeout(() => { if (h.cena === k) this.G.hud.toast(c.t, c.r === this.M.casa || this.M.noMar() ? c.d : `${c.d}. Fica em ${CASA[c.r]}`, 5); }, 2600); if (c.r !== this.M.casa && !h.dicaMar) { h.dicaMar = 1; setTimeout(() => this.dica('mar', 7), 9000); } } this.M.keep(); }

  // ---------- com quem falar ----------
  achar(quem) {
    const v = this.G.vila; if (!v?.npcs.length || v.r?.id !== this.M.casa) return null; const [k, x] = quem.split(':'), vale = (n) => !n.oculto && !['caido', 'foge', 'escapa', 'fora'].includes(n.fase), f = { rei: (n) => n.rei, conselheiro: (n) => n.conselheiro && !n.rei, neg: (n) => n.neg === x, rua: (n) => n.rua === x, banca: (n) => n.trab === 'banca', id: (n) => n.id === x }[k]; return v.npcs.find((n) => f(n) && vale(n)) || (this.t > 20 ? v.npcs.find((n) => n.neg === 'taberna' && vale(n)) || v.npcs.find((n) => n.neg && vale(n)) : null);
  }
  destino() { const c = this.C, { G, M } = this; if (G.alem || !c || M.noMar()) return this.h.cena === 'praia' ? { x: 0, z: 140 } : null; if (c.r !== M.casa) return G.reinos.find((r) => r.id === M.casa).porto.fim; if (c.quem) return this.alvo; if (c.fogos) return G.world.pyres.filter((f) => !f.lit).sort((a, b) => dist(a, G.pl.pos) - dist(b, G.pl.pos))[0]; return null; }
  meta() {
    const { h, C: c, M, G } = this; if (['praia', 'mortos', 'chama'].includes(h.cena) && (M.casa !== 'hrafnvik' || M.noMar())) return null; if (h.cena === 'praia') return ['A chegada', 'Siga até o portão da vila']; if (h.cena === 'mortos') return ['Ladrão na praia', 'Lute, ou corra para o portão']; if (h.cena === 'chama') return ['A chegada', 'Alguém vem falar com você']; if (!c || (M.noMar() && c.r === M.casa)) return null; if (M.noMar()) return null;
    if (c.r !== M.casa) return [c.t, `Navegue até ${CASA[c.r]}. O píer fica na praia`]; if (c.conta) return [c.t, `${c.d}: ${Math.min(c.n, this.feitos(c.conta) - (h.ini ?? this.feitos(c.conta)))} de ${c.n}`]; if (c.luta) { const n = this.briga?.filter((e) => e.alive).length; return [c.t, n ? `${n} de pé` : c.d]; } if (c.quem && this.alvo) return [c.t, `${c.d}, a ${Math.round(dist(this.alvo, G.pl.pos))} m`]; return [c.t, c.d];
  }
  noMapa(ponto) { const c = this.C, r = c && this.G.reinos.find((q) => q.id === c.r); if (r) ponto(r.porto.fim.x + 24, r.porto.fim.z - 24, '#6d3fa0', c.t, 7); }
  asks() { const n = this.alvo, { G } = this, v = G.vila; if (!n || !this.C?.quem || v.papo || v.crime.n || v.alarme > v.t || dist(n, G.pl.pos) > (n.posto?.tipo === 'trono' ? 3.6 : 2.7)) return null; return { t: `Falar com ${n.nome}`, f: () => this.conversar(n, v) }; }

  // ---------- conversa e escolha ----------
  contar(v, n, L, op) { v.abrirPapo(n, 1); const p = v.papo; p.ocupado = v.t + 99; n.escolhas = null; const f = (i) => { if (v.papo !== p) return; if (i >= L.length) { p.ini = v.t; p.ocupado = v.t; n.escolhas = op; return; } const d = v.dizer(n, L[i], { prio: 6, gesto: 1, humor: 0.1 }); v.depois(d + 0.2, () => f(i + 1)); }; f(0); }
  conversar(n, v) { const c = this.C, h = this.h, k = c.falaSe && Object.keys(c.falaSe).find((m) => h.marcas[m]); this.contar(v, n, k ? c.falaSe[k] : c.fala, c.op.map((o) => ({ t: o.t, f: () => this.escolher(n, v, o) }))); }
  escolher(n, v, o) {
    const { G, M } = this, b = M.bolsa; if (o.custa && b.ouro < o.custa) { G.hud.nota(`Faltam ${o.custa - b.ouro} de ouro para isso`, false); return; } n.escolhas = null; const cena = this.h.cena; if (o.custa) { b.ouro -= o.custa; G.audio.moeda(); }
    G.lacos.dialogo(v, n, o.eu, o.resp, { humor: (o.ef?.rel || 0) < 0 ? -0.9 : 0.5, gesto: o.ef?.gesto, fim: () => { if (this.h.cena !== cena) return; this.efeito(o.ef, n, v); if (o.eco) this.eco(o.eco); if (o.fim) this.acabar(o.fim); else this.ir(o.vai); v.depois(1.5, () => v.papo?.n === n && v.fecharPapo()); } });
  }
  efeito(e, n, v) { // toda escolha mexe em alguma coisa, e o jogo diz o quê
    if (!e) return; const { G, M } = this, b = M.bolsa, s = G.lendas.s; if (e.caminho) s.caminho = lim(s.caminho + e.caminho, -100, 100); if (e.renome) s.renome += e.renome; if (e.marca) this.h.marcas[e.marca] = 1; if (e.ouro) M.ganhar(e.ouro, 'Da sua escolha'); if (e.flechas) { b.flechas += e.flechas; G.save.flechas = b.flechas; G.hud.nota(`Você ganhou ${e.flechas} flechas`, true); } if (e.dano) { G.pl.hp = Math.max(8, G.pl.hp - e.dano); G.fx.blood(G.pl.pos.x, G.pl.pos.y + 1.2, G.pl.pos.z); G.audio.hurt(); } if (e.item && ITENS[e.item]) G.arsenal.achou(e.item, 'Veio da sua escolha'); if (e.feito) G.lacos.feito(e.feito, n);
    if (e.rel && n && v) { v.marcar(n, e.rel); v.depois(0.4, () => G.hud.nota(`${n.nome} vai se lembrar disso`, e.rel > 0)); } for (const [r, q] of Object.entries(e.fama || {})) { b.fama[r] = lim((b.fama[r] || 0) + q, -100, 100); if (Math.abs(q) > 4) setTimeout(() => G.hud.nota(`${CASA[r]}: ${q > 0 ? 'falam bem' : 'falam mal'} de você`, q > 0), 1600); } if (e.vinganca) this.h.vinga = G.save.time + 90 + R() * 80;
    if (e.barco && !b.navios.some((x) => x.nome === e.barco)) { b.navios.push({ m: 'faering', r: 'hrafnvik', nome: e.barco, dano: 0 }); if (!G.frota.temNavio()) { b.navio = b.navios.length - 1; if (!G.frota.bordo) G.frota.trocar(M.casa); } setTimeout(() => G.hud.toast(e.barco, 'Um barco seu, à espera no píer', 4), 900); }
  }
  eco(l) { this.h.ecos = [{ l, r: this.M.casa, em: this.G.save.time }, ...this.h.ecos].slice(0, 6); }
  boato(v) { const L = this.h.ecos.filter((e) => e.r === v.r.id || this.G.save.time - e.em > 240); return L.length && R() < 0.4 ? sort(L.slice(0, 3)).l : null; }
  acabar(k) { const F = FINS[k], h = this.h, { G } = this; h.fins.push(k); h.titulo = F.nome; h.cena = 'livre'; h.nova = G.save.time + 150; this.alvo = null; setTimeout(() => { G.audio.horn(); G.hud.toast(F.t, F.s, 7); G.lacos.comemorar('frota'); }, 2500); this.M.keep(); }

  // ---------- a chegada ----------
  porta() { const v = this.G.vila; return v?.npcs.find((n) => n.id === 'npcs-30' && !n.oculto) || v?.npcs.find((n) => n.neg === 'cura') || null; }
  perguntar(n, v, abre) { const h = this.h; this.contar(v, n, abre, CAMINHOS.filter((c) => c.k !== h.caminho || h.fins.length < 1).map((c) => ({ t: c.t, f: () => { n.escolhas = null; this.G.lacos.dialogo(v, n, c.t + '.', c.resp, { humor: 0.5, fim: () => { h.caminho = c.k; h.marcas = {}; if (c.eco) this.eco(c.eco); this.efeito(c.ef, n, v); if (c.k === 'livre') { h.cena = 'livre'; h.nova = Infinity; this.M.keep(); } else this.ir(c.k); v.depois(1.5, () => v.papo?.n === n && v.fecharPapo()); } }); } })).slice(0, 5)); }
  opcoes(n, v) { return n === this.porta() && v.r?.id === 'hrafnvik' && ['livre', 'velho'].includes(this.h.cena) ? [{ t: 'Escolher um caminho', f: () => this.perguntar(n, v, [this.h.fins.length ? VOLTA : PERGUNTA]) }] : this.C && n === this.porta() ? [{ t: 'Mudar de caminho', f: () => this.perguntar(n, v, ['Os fios se cortam e se amarram. Para onde agora?']) }] : []; }
  chegada(dt) {
    const { h, G } = this, p = G.pl, v = G.vila; if (h.cena === 'praia') {
      if (this.t > 1.2 && !this.disse) { this.disse = true; G.hud.legenda('', PRAIA.corvo, 4); this.dica('anda', 6); } if (this.t > 5 && (p.pos.z < 153 || this.t > 45) && dist(p.pos, { x: 0, z: 158 }) < 45) { const a = rumo(p.pos, { x: 0, z: 140 }) + 0.5; let x = p.pos.x + Math.sin(a) * 7, z = p.pos.z + Math.cos(a) * 7; if (heightAt(x, z) < 0.6) { x = 0; z = 146; } const e = new Draugr(fora(G, 'minion', 'praia'), G, 'minion', x, z, 'missao', true); e.gid = null; e.hp = e.max = 66; G.enemies.push(e); e.rise(); this.mortos = e; h.cena = 'mortos'; this.t = 0; G.hud.legenda('Guarda', PRAIA.guarda[0], 4); G.audio.voz('m', 3, 0.8, 3); setTimeout(() => this.dica('luta', 7), 1500); } return; }
    if (h.cena === 'mortos') { const e = this.mortos, longe = e && dist(e.pos, p.pos) > 24; if (!e || !e.alive || longe || this.t > 70 || p.dead) { h.marcas = {}; h.chegou = !e?.alive && !p.dead ? (p.hp < p.maxHp * 0.5 ? 'ferido' : 'ajudou') : 'correu'; if (e?.alive) { G.hud.nota('Os guardas acabaram com ele', false); if (this.G.lacos) e.hurt(999, true); } else this.efeito({ renome: 2, caminho: 2 }); h.cena = 'chama'; this.t = 0; if (v) { v.alarme = 0; for (const n of v.npcs) if (n.fase === 'foge') { n.fase = 'livre'; n.ate = v.t + R() * 4; } } this.M.keep(); } return; }
    if (h.cena === 'chama') { // quem viu tudo vem até você
      if (this.t > 1 && !this.disseF) { this.disseF = true; this.dica('fala', 5); }
      const n = this.porta(); if (!n || !v || this.t < 2.5 || v.papo || p.dead || dist(p.pos, v.centro) > 62) return; if (dist(n, p.pos) < 3.2) { v.soltar(n); n.fase = 'livre'; n.ate = v.t + 60; n.cam = null; h.cena = 'velho'; this.perguntar(n, v, [PRAIA[h.chegou] || PRAIA.ferido, PERGUNTA]); if (h.chegou === 'ajudou') v.marcar(n, 12); return; }
      if (this.t > this.chamou) { this.chamou = this.t + 32; v.abordar(n, () => {}, { dura: 30 }); } }
  }
  feitos(k) { return this.M.bolsa.feitos[k] || 0; }
  atualizar(dt) {
    const { G, M, h } = this; if (G.mode !== 'play' || G.alem || M.caindo) return; this.t += dt; if (['praia', 'mortos', 'chama'].includes(h.cena)) return this.chegada(dt); if ((this.segT += dt) < 0.4) return; this.segT = 0; const v = G.vila, c = this.C;
    if (h.vinga && G.save.time > h.vinga && v?.r && !M.noMar() && G.lacos.calmo(v) && G.lacos.pronto('viloes-22', 'viloes-26')) { h.vinga = 0; G.hud.toast('A conta chegou', 'Alguém não gostou da sua escolha', 4); G.lacos.bando([['viloes-22', 'pirata'], ['viloes-26', 'pirata']], 'rua', G.pl.pos); }
    if (h.nova && G.save.time > h.nova && v?.r?.id === 'hrafnvik' && G.lacos.calmo(v) && !v.abordando && !v.fes) { const n = this.porta(); h.nova = Infinity; if (n) v.abordar(n, () => this.perguntar(n, v, [`${h.titulo}. É assim que chamam você agora.`, VOLTA]), { corre: false, dura: 60 }); }
    if (!c || M.noMar() || c.r !== M.casa) { this.alvo = null; return; } if (c.quem) this.alvo = this.achar(c.quem); if (c.fogos && G.save.lit.length >= c.fogos) return this.ir(c.vai); if (c.conta) { h.ini ??= this.feitos(c.conta); if (this.feitos(c.conta) - h.ini >= c.n) return this.ir(c.vai); }
    if (c.luta && v) { if (!this.briga) { if (this.t < 7 || G.pl.dead || !G.lacos.pronto(...c.luta.map((x) => x[0]))) return; const L = G.lacos.bando(c.luta, 'missao', G.pl.pos, 7, 13); if (!L.length) return; this.briga = L; G.hud.toast(c.t, c.d, 4); G.hud.legenda('Capanga', c.grito, 4); G.audio.voz('m', 3, 0.9, 6); } else if (!this.briga.some((e) => e.alive)) { this.efeito(c.ef); this.ir(c.vai); } else if (this.briga.every((e) => !e.alive || e.dist > 60) || G.pl.dead) { for (const e of this.briga) if (e.alive) G.lacos.sumir(e); G.hud.nota('Você escapou. Vão contar isso também', false); this.ir(c.foge); } }
  }
}
