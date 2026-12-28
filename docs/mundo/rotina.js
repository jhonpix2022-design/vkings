// A vida solta do povo: entrar e sair de casa de verdade, buscar abrigo num ataque (cada um na sua porta), sair pelos portões para a mata e a praia,
// andar em curvas, parar para olhar, cumprimentar quem passa. Os planos em si são tocados por mundo/lida.js.
import { collide, soloAt, heightAt, blocked } from '../world.js';
import { Mapa } from '../vila/vila.js'; import { DIZ, FALA } from './lida.js'; import { Trilhas } from './trilhas.js';
const R = Math.random, rr = (a, b) => a + R() * (b - a), sort = (l) => l[(R() * l.length) | 0], dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rumo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), ang = (d) => Math.atan2(Math.sin(d), Math.cos(d));
const NOITE = 2.3, VAGAS = { salao: 16, estalagem: 7 }, PERTO_PRACA = 12;
Object.assign(DIZ, {
  dormir: ['Dormir. Amanhã a lenha continua lá.', 'Para casa. A noite não é lugar de gente.'], casa: ['Passar em casa, ver se a panela não queimou.', 'Descansar os pés um pouco. Só um pouco.'], visita: ['Ver um vizinho. Ele me deve uma história e um martelo.', 'Levar notícia para uma amiga. Ela já sabe, mas finge que não.'],
  volta: ['Andar. A cabeça funciona melhor com os pés mexendo.', 'Dar a volta no reino antes que me achem trabalho.'], cerca: ['A paliçada tem estaca solta. Prego hoje ou choro amanhã.', 'Consertar a cerca. Ninguém agradece, até o dia em que ela segura.'], ervas: ['Colher milefólio na mata. Nasce perto das pedras.', 'Cogumelo e erva. Sei quais são bons. Quase todos.'], tronco: ['Cortar um tronco lá fora e trazer no ombro.', 'A mata chama. Volto com lenha ou com desculpa.'],
  pesca: ['Pescar na praia. O peixe não vem até a praça.', 'Hoje a maré está boa. Dizem.'], lavar: ['Lavar roupa na água. O sal tira até sangue.', 'Levar o cesto até a praia. Roupa não se lava sozinha.'], fora: ['Ver a mata, ver o mar. Muro cansa.', 'Caminhar até onde a estrada fica quieta.'], vizinho: ['Visitar quem mora na mata. Sempre volto com mel ou com fofoca.'], cavalos: ['Ver os cavalos no haras. Olhar é de graça.'], muro: ['Dar a volta por fora do muro. Rastro de lobo se vê de manhã.'], fogo: ['Água! Depois a gente conversa!'],
});
Object.assign(FALA, { junto: ['Vem comigo. Andar sozinho é ruim para o juízo.', 'Vou lá fora. Quer vir?', 'Me acompanha? Prometo não falar da minha perna.'], chamas: ['Baldes! Tragam água!', 'Passa o balde! Rápido!'], porta: ['Sou eu! Abra!', 'Ô de casa!'] });
const PASSA = [['Bom te ver de pé!', 'De pé, sim. Reto, ainda não.'], ['Para onde vai com essa pressa?', 'Fugindo do trabalho.', 'Me espera!'], ['E a sua mãe?', 'Mandando em todo mundo.', 'Então está bem.'], ['Vai chover?', 'O joelho diz que não.', 'O meu diz que sim.'], ['Achou a cabra?', 'Ela me achou.'], ['Você me deve dois ovos.', 'Um. O outro quebrou.', 'Quebrou na sua boca.'], ['Viu o urso?', 'Vi a marca. Do tamanho de um escudo.', 'Então eu volto mais cedo.'], ['Pega peixe hoje?', 'Pega frio, isso eu garanto.']];
const PORTA_ABERTA = ['Entre, entre. Já tem sopa.', 'Está aberta!', 'Limpe os pés!'], CORRE = ['Para dentro! Tranquem!', 'A minha porta está aberta, corram!', 'Cabe mais um! Entre!'];

export class Rotina {
  constructor(G, M) { Object.assign(this, { G, M, t: 0, encs: [], portaT: new WeakMap(), rotaT: 0 }); G.rotina = this; new Trilhas(G, M); }
  noite() { return (this.G.hora || 0) > NOITE; }
  perigo(v) { return v.alarme > v.t || !!v.crime.n || !!this.G.cerco?.em(v); }
  comum(n) { return !n.guarda && !n.rei && !n.conselheiro && !n.cacador && !n.campo && !n.eco && !n.sua && !n.rua; }
  loja(n) { return String(n.trab).startsWith('n_') || n.trab === 'banca'; }

  // ---------- casas ----------
  portas(v) { return v.casasAbertas ||= this.G.casas.portas(v.r).filter((h) => !h.c.cabana && h.c.tipo !== 'venda').map((h) => ({ h, c: h.c })); }
  livre(o) { return !this.G.casas.minha(o.h) && !this.queima(o.c); }
  queima(c) { return !!this.G.cerco?.fogos.some((F) => F.a.c === c); }
  lar(v, n) { this.G.lida.casaDe(v, n); const c = v.L.casas[n.lar], o = this.portas(v).find((q) => q.c === c); if (o && this.livre(o)) return c; const l = this.portas(v).filter((q) => !q.c.tipo && this.livre(q)); return l.length ? l[n.lar % l.length].c : null; }
  gente(v, c) { let k = 0; for (const o of v.npcs) if (o.dentro?.c === c || (o.fase === 'foge' && o.abrigo === c)) k++; return k; }
  passoCasa(c, dura, x) { return { x: c.x, z: c.z, yaw: c.yaw, faz: ['parado'], dura, ao: 'entra', c, ...x }; }
  chegou(v, n) { // o último passo do caminho era uma porta, ou um incêndio
    const p = n.posto; if (p?.ao === 'entra') { this.entrar(v, n, p.c, { dura: n.dura, bate: p.bate, sono: p.sono, ja: p.ja }); return true; } if (p?.g && !p.ja) v.gesto(n, p.g); if (p?.ao === 'apaga') { v.gesto(n, 'colhe'); v.depois(0.6, () => { const F = p.F, C = this.G.cerco; this.G.fx.splash?.(F.x, heightAt(F.x, F.z) + 1, F.z); this.G.fx.dust(p.x + Math.sin(p.yaw) * 1.4, n.y + 0.8, p.z + Math.cos(p.yaw) * 1.4, 7); if (C.fogos.includes(F) && (F.agua = (F.agua || 0) + 1) > 1) { C.apagarFogo(F); v.gesto(n, 'limpa'); } }); } return false;
  }
  entrar(v, n, c, { dura = 20, bate, sono, medo, ja } = {}) {
    v.soltar(n); n.cam = null; n.g = null; n.enc = null; n.abrigo = null; n.levando = false; n.fase = 'casa'; n.dentro = { c, k: ja ? 'dentro' : bate ? 'bate' : 'entra', t0: v.t, dura, medo, sono }; if (ja) this.sumir(v, n); else if (bate && dist(n, this.G.pl.pos) < 12) { v.dizer(n, sort(FALA.porta), { humor: 0.4 }); this.G.audio.noise(260, 90, 0.08, 0.35, 'lowpass', 1, 0.3); this.G.audio.noise(260, 90, 0.08, 0.35, 'lowpass', 1, 0.6); }
  }
  sumir(v, n) { const d = n.dentro; d.k = 'dentro'; d.ate = v.t + (d.sono ? 1e6 : d.dura * (d.medo ? 1 : rr(0.8, 1.2))); n.oculto = true; n.v = 0; n.ex = n.ez = 0; if (v.papo?.n === n) v.fecharPapo(); }
  ranger(c, medo) { const d = dist(c, this.G.pl.pos); if (d < 18) { this.G.audio.noise(420, 140, 0.3, (medo ? 0.3 : 0.16) / (1 + d * 0.12), 'lowpass'); this.G.audio.tone(210, 150, 0.3, 0.05 / (1 + d * 0.12), 'sawtooth'); } }
  mover(v, n, dt) { // atravessando a porta, ou lá dentro
    const d = n.dentro, c = d.c; if (n.fase !== 'casa') { n.dentro = null; n.oculto = false; return v.mover(n, dt); } if (d.k === 'dentro') return; const s = Math.sin(c.yaw), z = Math.cos(c.yaw), sai = d.k === 'sai'; v.virar(n, c.yaw + (sai ? Math.PI : 0), dt, d.medo ? 7 : 3.2, d.medo ? 40 : 14);
    if (d.k === 'bate') { v.clip(n, 'bate'); if (v.t - d.t0 > 1.5) { d.k = 'entra'; d.t0 = v.t; if (dist(n, this.G.pl.pos) < 9 && R() < 0.6 && v.t > v.legendaAte) this.G.hud.legenda('De dentro', sort(PORTA_ABERTA), 1.8); } return; }
    if (!d.rangeu) { d.rangeu = 1; this.ranger(c, d.medo); } const u = (n.x - c.x) * s + (n.z - c.z) * z, l = (n.x - c.x) * z - (n.z - c.z) * s, V = d.medo && !sai ? 2.9 : 1.15; n.v = V; const du = (sai ? -1 : 1) * V * dt, nl = l * (1 - Math.min(1, dt * 7)); n.x = c.x + s * (u + du) + z * nl; n.z = c.z + z * (u + du) - s * nl; n.y = v.altura(n.x, n.z); v.clip(n, V > 2 ? 'corrida' : n.passo, v.cadencia(n, V > 2 ? 'corrida' : n.passo, V));
    if (sai ? u < -0.55 : u > 0.95) { if (!sai) return this.sumir(v, n); const sono = d.sono; n.dentro = null; n.fase = 'livre'; n.ate = v.t + (sono ? 3.6 : rr(0.1, 1.2)); if (this.perigo(v) && this.comum(n)) { n.medoDe ||= v.centro; v.fugir(n, this.G.cerco?.ativo?.p || n.medoDe); } else if (sono) v.gesto(n, 'espreguica'); else if (R() < 0.3) v.gesto(n, 'olhalonge'); }
  }
  espera(v, n) { // chamado de tempos em tempos para quem está numa casa
    const d = n.dentro; if (n.fase !== 'casa') { n.dentro = null; n.oculto = false; return; } if (d.k !== 'dentro') return; const fogo = this.queima(d.c), mal = this.perigo(v); if (mal && !fogo) { d.medo = true; d.calma = 0; return; }
    if (d.medo && !fogo && !d.calma) { d.calma = 1; d.ate = v.t + rr(2, 14); } if (d.sono && !this.noite() && !d.acorda) { d.acorda = 1; d.ate = v.t + rr(1, 40); } if (v.t < d.ate && !fogo) return; if (v.t < (this.portaT.get(d.c) || 0)) return;
    this.portaT.set(d.c, v.t + rr(1, 2)); d.k = 'sai'; d.rangeu = 0; d.t0 = v.t; n.oculto = false; const s = Math.sin(d.c.yaw), z = Math.cos(d.c.yaw); n.x = d.c.x + s * 0.8; n.z = d.c.z + z * 0.8; n.y = v.altura(n.x, n.z); n.yaw = d.c.yaw + Math.PI; n.clip = '';
  }

  // ---------- ataque: cada um corre para uma porta que ainda tem lugar ----------
  abrigar(v, n, de) {
    if (n.fase === 'foge') return; if (n.dentro) { if (n.dentro.k === 'sai') { n.dentro.k = 'entra'; n.dentro.medo = true; } return; } const q = { x: de?.x ?? v.centro.x, z: de?.z ?? v.centro.z }; n.medoDe = q; n.enc = null; n.junto = null;
    if (n.onde === 'mato' && this.fora(v, n)) { const d = dist(q, n); if (d > 45 && !this.G.cerco?.em(v)) return; v.soltar(n); n.g = null; n.plano = null; n.abrigo = null; n.fase = 'foge'; n.ate = v.t + rr(14, 22); n.cam = null; if (d < 34 && v.mato?.ok) { const a = rumo(q, n); for (const g of [0, 0.7, -0.7, 1.3, -1.3]) { const x = n.x + Math.sin(a + g) * 16, z = n.z + Math.cos(a + g) * 16, c = v.mato.m.b[v.mato.m.cel(x, z)] === 0 && v.mato.m.achar(n.x, n.z, x, z); if (c) { n.cam = c; n.corre = true; break; } } } return; }
    const dn = dist(q, n), L = this.portas(v), nobre = n.rei || n.conselheiro; let m = null, mq = 1e9; const meu = v.L.casas[n.lar]; for (const o of L) { const c = o.c, d = dist(n, c), e = dist(q, c), k = this.gente(v, c), cabe = VAGAS[c.tipo] || 4; const x = d + (c === meu ? -9 : 0) + (nobre && c.tipo === 'salao' ? -60 : 0) + (k >= cabe ? 90 + k * 9 : k * 2.5) + (e < 13 ? 45 : 0) + (e < dn && d > 4 ? 12 : 0) + (this.livre(o) ? 0 : 500) + (n.semAbrigo === c ? 70 : 0) + R() * 5; if (x < mq) { mq = x; m = c; } }
    v.soltar(n); n.g = null; n.plano = null; n.fase = 'foge'; n.ate = v.t + 26 + R() * 6; n.abrigo = m; n.travado = 0; if (!m) { const a = rumo(q, n); v.irPara(n, n.x + Math.sin(a) * 15, n.z + Math.cos(a) * 15, true); } else if (n.onde && n.onde !== 'vila') { n.cam = this.G.lida.rota(v, n, m.x, m.z); n.corre = true; } else v.irPara(n, m.x, m.z, true);
    if (R() < 0.4) v.dizer(n, v.txt(v.crime.n ? v.F.FUGA : v.F.MORTOS, n), { prio: 2, humor: -1 });
  }
  alcancou(v, n) { // chegou à porta: entra se ainda couber
    const c = n.abrigo; if (!c || dist(n, c) > 1.3) return false; if (this.queima(c) || this.gente(v, c) - 1 >= (VAGAS[c.tipo] || 4) + 2) { n.semAbrigo = c; n.fase = 'livre'; this.abrigar(v, n, n.medoDe); return false; } if (v.t < (this.portaT.get(c) || 0)) return false; this.portaT.set(c, v.t + 0.35); if (R() < 0.25 && dist(n, this.G.pl.pos) < 14) v.dizer(n, sort(CORRE), { prio: 2, humor: -0.8 }); this.entrar(v, n, c, { medo: true, dura: rr(8, 16) }); return true;
  }
  fogo(v, c) { for (const n of v?.npcs || []) { if (n.dentro?.c === c && n.dentro.k !== 'sai') n.dentro.ate = 0; if (n.fase === 'foge' && n.abrigo === c) { n.semAbrigo = c; n.fase = 'livre'; v.fugir(n, n.medoDe); } } }
  baldes(v) { // passado o ataque, gente sai de casa com baldes para apagar o que ainda queima
    const po = v.r.cidade?.poco, usados = new Set(); for (const F of this.G.cerco.fogos) { if (F.v !== v) continue; const c = F.a.c, L = v.npcs.filter((n) => this.comum(n) && !usados.has(n) && ['casa', 'foge', 'livre', 'posto', 'indo'].includes(n.fase) && n.onde !== 'mato' && (!n.oculto || n.dentro)).sort((a, b) => dist(a, F) - dist(b, F)).slice(0, 3);
      L.forEach((n, i) => { usados.add(n); const a = c.yaw + Math.PI + (i - 1) * 0.5, x = c.x + Math.sin(a) * 2.3, z = c.z + Math.cos(a) * 2.3, w = i * 2.1; n.plano = { nome: 'fogo', i: 0, l: [...(po ? [{ x: po.x + Math.sin(w) * 1.55, z: po.z + Math.cos(w) * 1.55, yaw: w + Math.PI, faz: ['colhe'], prop: 'cesto', dura: 1.6, corre: true }] : []), { x, z, yaw: rumo({ x, z }, c), faz: ['cintura'], dura: 6, corre: true, leva: 'cesto', ao: 'apaga', F }] }; if (n.dentro) { n.dentro.ate = v.t + rr(0.5, 3); n.dentro.calma = 1; } else { v.soltar(n); n.fase = 'livre'; n.ate = v.t + rr(0.5, 2); } if (!i) v.depois(2, () => v.dizer(n, sort(FALA.chamas), { prio: 2, humor: -0.6 })); }); }
  }

  // ---------- fora dos muros ----------
  raioM(v) { return v.raioM ||= Math.min(...(v.r?.portoes || []).map((q) => dist(q, v.centro)), 99); }
  fora(v, p) { return dist(p, v.centro) > this.raioM(v) + 2; }
  portoes(v) { return v.vaos ||= (v.r.portoes || []).map((q) => { const s = Math.sin(q.yaw), c = Math.cos(q.yaw); return { q, d: { x: q.x - s * 3, z: q.z - c * 3 }, f: { x: q.x + s * 5, z: q.z + c * 5 } }; }); }
  medir(v) { // mapa grosso da redondeza, medido um pouco a cada quadro
    if (!v.mato) { if (!this.portoes(v).length) return; const V = v.centro, ri = this.raioM(v), A = Math.min(ri + 62, 128), e = { x: 0, z: 0 }, P = v.r.porto.entrada; v.mato = { ok: false, P: { ervas: [], tronco: [], praia: [], vista: [] }, tent: 0, A, m: new Mapa(V.x - A, V.z - A, V.x + A, V.z + A, (x, z) => { const d = Math.hypot(x - V.x, z - V.z); if (d < ri + 1.4 || d > A) return false; const h = soloAt(x, z); if (h < 0.75 || Math.abs(soloAt(x + 1, z) - h) > 0.75 || Math.abs(soloAt(x, z + 1) - h) > 0.75) return false; e.x = x; e.z = z; collide(e, 0.6); return Math.hypot(e.x - x, e.z - z) < 0.05; }, 1.5, true) }; v.mato.P0 = P; }
    const X = v.mato, t0 = performance.now(); if (!X.m.pronto) { while (!X.m.encher(16) && performance.now() - t0 < 0.7); return; }
    while (X.tent < 900 && performance.now() - t0 < 0.6) { X.tent++; const a = R() * 6.283, d = rr(this.raioM(v) + 7, X.A - 3), x = v.centro.x + Math.sin(a) * d, z = v.centro.z + Math.cos(a) * d; if (X.m.b[X.m.cel(x, z)] || this.perigoso(v, { x, z })) continue; const h = soloAt(x, z); let y = 0, bx = 9; for (let i = 0; i < 12; i++) { const w = i / 12 * 6.283, q = soloAt(x + Math.sin(w) * 6, z + Math.cos(w) * 6); if (q < bx) { bx = q; y = w; } }
      const longe = (l, m) => l.every((q) => dist(q, { x, z }) > m); if (bx < -0.2 && h < 1.9) { if (X.P.praia.length < 9 && longe(X.P.praia, 6)) X.P.praia.push({ x, z, yaw: y }); continue; } if (bx < h - 2.2 && X.P.vista.length < 6 && longe(X.P.vista, 12)) { X.P.vista.push({ x, z, yaw: y }); continue; }
      let arv = null; for (let i = 0; i < 10 && arv === null; i++) { const w = i / 10 * 6.283, px = x + Math.sin(w) * 1.25, pz = z + Math.cos(w) * 1.25, e = { x: px, z: pz }; collide(e, 0.02); if (Math.hypot(e.x - px, e.z - pz) > 0.03 && !blocked(px, heightAt(px, pz) + 1, pz)) arv = w; } if (arv !== null) { if (X.P.tronco.length < 9 && longe(X.P.tronco, 7)) X.P.tronco.push({ x, z, yaw: arv }); } else if (X.P.ervas.length < 16 && longe(X.P.ervas, 6)) X.P.ervas.push({ x, z, yaw: R() * 6.28 }); }
    if (X.tent >= 900) X.ok = true;
  }
  perigoso(v, p) { const { G } = this, hr = v.r.id === 'hrafnvik'; if ((hr ? G.world.pyres : []).some((c) => dist(c, p) < 24)) return true; return G.enemies.some((e) => e.alive && dist(e.pos, p) < 20) || (G.fauna?.hostis?.() || []).some((b) => dist(b.pos, p) < 20); }
  podeSair(v) { const c = this.G.clima; return !!v.mato?.ok && !(c?.molhado || c?.frio) && (this.G.hora || 0) < 2.05 && !this.perigo(v) && !v.fes && !v.r.saque; }
  rota(v, n, x, z) { // da vila para a mata e de volta, sempre por um portão
    const de = this.fora(v, n), para = this.fora(v, { x, z }), X = v.mato, L = this.portoes(v); if (!X?.m.pronto || !L.length) return null; if (de && para) { n.onde = 'mato'; return this.G.trilhas.caminho(v, n, n, { x, z }); } if (!de && !para) { n.onde = 'vila'; return v.mapa.achar(n.x, n.z, x, z) || [[x, z]]; }
    for (const g of [...L].sort((a, b) => dist(a.q, n) + dist(a.q, { x, z }) - dist(b.q, n) - dist(b.q, { x, z })).slice(0, 2)) { const u = rr(-0.8, 0.8), s = Math.cos(g.q.yaw) * u, c = -Math.sin(g.q.yaw) * u, D = [g.d.x + s, g.d.z + c], F = [g.f.x + s, g.f.z + c]; if (para) { const a = v.mapa.achar(n.x, n.z, ...D), b = a && this.G.trilhas.caminho(v, n, { x: F[0], z: F[1] }, { x, z }); if (b) { n.onde = 'mato'; return [...a, F, ...b]; } } else { const a = this.G.trilhas.caminho(v, n, n, { x: F[0], z: F[1] }); if (a) { n.onde = 'vila'; return [...a, D, ...(v.mapa.achar(...D, x, z) || [[x, z]])]; } } }
    if (para) return null; n.onde = 'vila'; const g = L.reduce((a, b) => (dist(a.q, n) < dist(b.q, n) ? a : b)); return [[g.f.x, g.f.z], [g.d.x, g.d.z], ...(v.mapa.achar(g.d.x, g.d.z, x, z) || [[x, z]])];
  }
  desvio(v, n, x, z) { if (!v.r || !v.mato?.m.pronto || n.campo || n.eco || n.cacador || n.guarda || n.sua || (n.onde !== 'mato' && n.onde !== 'vila')) return null; if (!this.fora(v, n) && !this.fora(v, { x, z })) return null; return this.rota(v, n, x, z); }

  // ---------- planos ----------
  lotada(v) { if (v.t < (v.lotT || 0)) return v.lot; v.lotT = v.t + 0.7; let k = 0; for (const n of v.npcs) if (!n.oculto && !n.guarda && !n.rei && dist(n, v.centro) < PERTO_PRACA) k++; return v.lot = !!v.r && k > (v.r.cidade?.burgo ? 14 : 9); }
  folgado(v, l) { // entre os lugares vagos, prefere o que tem menos gente em volta
    if (l.length < 2 || l[0].tipo === 'roda') return null; let m = null, mq = 1e9; for (let i = 0; i < Math.min(5, l.length); i++) { const p = sort(l); let q = R() * 1.5; for (const o of v.npcs) if (!o.oculto && dist(o, p) < 5) q++; if (q < mq) { mq = q; m = p; } } return m;
  }
  chao(v, a, b) { for (let i = 0; i < 24; i++) { const w = R() * 6.283, d = rr(a, b), x = v.centro.x + Math.sin(w) * d, z = v.centro.z + Math.cos(w) * d, k = v.mapa.cel(x, z); if (k < 0 || v.mapa.b[k] || blocked(x, heightAt(x, z) + 1, z) || v.npcs.some((o) => !o.oculto && dist(o, { x, z }) < 4)) continue; return { x, z }; } return null; }
  volta(v, k) { const L = []; for (let i = 0; i < k; i++) { const p = this.chao(v, 13, this.raioM(v) - 5); if (p) L.push({ ...p, yaw: R() < 0.6 ? rumo(p, v.centro) + rr(-0.6, 0.6) : R() * 6.28, faz: ['parado', 'cintura', 'ouve'], dura: rr(4, 11), g: R() < 0.5 ? sort(['olhalonge', 'coca', 'ajeita', 'limpa']) : null }); } return L; }
  plano(v, n, pl, forca) { // null: a lida escolhe entre os afazeres de sempre
    if (!v.r || !this.comum(n)) return null; const c = this.lar(v, n); if (this.noite()) return !this.loja(n) && c && R() < 0.82 ? pl('dormir', [this.passoCasa(c, 60, { sono: 1 })]) : null; if (!forca && R() < 0.22) return null;
    const x = R(); if (x < 0.56 && this.podeSair(v) && !this.loja(n) && v.npcs.filter((o) => o.onde === 'mato' && !o.oculto).length < (this.G.touch ? 10 : 16)) { const q = this.saida(v, n, pl, c); if (q) return q; }
    if (x < 0.66 && c) return pl('casa', [this.passoCasa(c, rr(25, 70)), ...this.volta(v, 1)]); if (x < 0.76) { const l = this.portas(v).filter((o) => o.c !== c && !o.c.tipo && this.livre(o) && this.gente(v, o.c) < 3); if (l.length) return pl('visita', [this.passoCasa(sort(l).c, rr(14, 34), { bate: 1 }), ...this.volta(v, 1)]); }
    if (x < 0.87) { const L = this.cerca(v); if (L.length) return pl('cerca', L); } const L = this.volta(v, 2 + ((R() * 3) | 0)); return L.length ? pl('volta', L) : null;
  }
  passeioFora(v, n, pl) { return this.podeSair(v) && v.npcs.filter((o) => o.onde === 'mato' && !o.oculto).length < (this.G.touch ? 11 : 18) ? this.saida(v, n, pl, null) : null; } // gente de passagem também conhece a mata
  cerca(v) { // estacas da paliçada, pelo lado de dentro
    const L = [], w0 = R() * 6.283; for (let k = 0; k < 14 && L.length < 2; k++) { const w = w0 + k * 0.28, s = Math.sin(w), c = Math.cos(w), V = v.centro; let d = 24, u = 0; for (; d < 60; d += 0.4) { const i = v.mapa.cel(V.x + s * d, V.z + c * d); if (i < 0) break; if (!v.mapa.b[i]) u = d; else if (d > this.raioM(v) - 4 && u) break; } if (u < this.raioM(v) - 4 || (v.r.portoes || []).some((q) => Math.hypot(q.x - V.x - s * u, q.z - V.z - c * u) < 7)) continue; L.push({ x: V.x + s * u, z: V.z + c * u, yaw: w, faz: ['martela'], prop: 'martelo', som: 'lenha', dura: rr(12, 24) }); } return L;
  }
  saida(v, n, pl, lar) {
    const P = v.mato.P, r = v.r, M = (p, x) => ({ ...p, onde: 'mato', ...x }), pega = (k, m = 1) => { const l = P[k].filter((p) => !this.perigoso(v, p) && !v.npcs.some((o) => o.posto && o.onde === 'mato' && dist(o.posto, p) < 3)); return l.length >= m ? sort(l) : null; }, pausa = (p) => M(p, { faz: ['ouve', 'cintura', 'parado'], dura: rr(8, 18), g: 'olhalonge' }); let x = R(), p, q;
    let L = null; if (x < 0.22 && (p = pega('ervas'))) { q = pega('ervas'); L = pl('ervas', [M(p, { faz: ['agacha'], prop: 'cesto', dura: rr(14, 24), leva: 'cesto' }), q && q !== p && M(q, { faz: ['agacha', 'colhe'], prop: 'cesto', dura: rr(10, 20), leva: 'cesto' }), { tipo: 'cliente', neg: 'cura', dura: 8, leva: 'cesto' }]); }
    else if (x < 0.42 && (p = pega('tronco'))) L = pl('tronco', [M(p, { faz: ['racha'], arma: 'machado_02', som: 'lenha', dura: rr(16, 28) }), { tipo: R() < 0.5 ? 'carga' : 'lenha', dura: 6, leva: 'tronco' }, lar && this.passoCasa(lar, rr(14, 26))]);
    else if (x < 0.58 && (p = pega('praia'))) L = pl('pesca', [M(p, { faz: ['pesca'], prop: 'vara', dura: rr(35, 70) }), { tipo: 'cliente', neg: 'peixaria', dura: 8, leva: 'cesto' }]);
    else if (x < 0.68 && (p = pega('praia'))) L = pl('lavar', [M(p, { faz: ['agacha'], prop: 'cesto', dura: rr(20, 36), leva: 'cesto' }), lar && this.passoCasa(lar, rr(14, 30), { leva: 'cesto' })]);
    else if (x < 0.76 && r.cabanas?.length) { const c = sort(r.cabanas); if (dist(c, v.centro) < v.mato.A - 4) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw); L = pl('vizinho', [M({ x: c.x - s * 0.9, z: c.z - k * 0.9, yaw: c.yaw }, { faz: ['conversa1', 'ouve', 'conversa2'], dura: rr(16, 30), g: 'bate' })]); } }
    else if (x < 0.82 && r.haras && dist(r.haras, v.centro) < v.mato.A - 8) { const h = r.haras, s = Math.sin(h.yaw), c = Math.cos(h.yaw), u = rr(-4, 4); p = { x: h.x + s * 3.4 + c * u, z: h.z + c * 3.4 - s * u }; L = pl('cavalos', [M({ ...p, yaw: h.yaw + Math.PI }, { faz: ['cintura', 'ouve'], dura: rr(12, 24), g: 'aponta' })]); }
    else if (x < 0.9) { const g = sort(this.portoes(v)), a = Math.atan2(g.q.x - v.centro.x, g.q.z - v.centro.z), l = []; for (let k = 1; k < 4; k++) { const w = a + k * 0.42, d = this.raioM(v) + 6, y = { x: v.centro.x + Math.sin(w) * d, z: v.centro.z + Math.cos(w) * d }; if (v.mato.m.b[v.mato.m.cel(y.x, y.z)] === 0 && !this.perigoso(v, y)) l.push(M({ ...y, yaw: w }, { faz: ['ouve', 'parado'], dura: rr(3, 7), g: k % 2 ? 'olhalonge' : 'ajeita' })); } if (l.length) L = pl('muro', l); }
    if (!L) { p = pega('vista') || pega('praia') || pega('ervas'); if (!p) return null; q = pega(sort(['vista', 'ervas', 'praia'])); L = pl('fora', [pausa(p), q && q !== p && pausa(q)]); } L.l = L.l.filter(Boolean); if (R() < 0.5) this.chamar(v, n, L); return L;
  }
  chamar(v, n, P) { // sai a dois: convida alguém que não está fazendo nada
    const o = v.npcs.find((q) => q !== n && this.comum(q) && !this.loja(q) && !q.passa && !q.oculto && !q.plano && !q.junto && ['posto', 'livre'].includes(q.fase) && !v.preso(q) && dist(q, n) < 16 && !v.npcs.some((w) => w.junto && w.par === q.id)); if (!o) return; o.junto = P; o.par = n.id; o.seguindo = null; v.soltar(o); o.fase = 'livre'; o.ate = v.t + 0.6; if (dist(n, this.G.pl.pos) < 13 && n.falaAte < v.t && !v.papo) v.dizer(n, sort(FALA.junto), { gesto: 1, humor: 0.6 });
  }
  passear(v, n) { // sem lugar na praça: escolhe outra coisa para fazer longe dali
    if (!v.r || !this.comum(n)) return false; const P = this.plano(v, n, (nome, l, x) => ({ nome, l, x, r: this.G.lida.estranho(v), i: 0 }), true); if (!P) return false; n.plano = P; while (P.i < P.l.length) if (this.G.lida.passo(v, n, P, P.l[P.i++])) return true; n.plano = null; return false;
  }

  // ---------- jeito de andar ----------
  natural(v, n) { // cada um tem a sua faixa: o caminho reto vira uma linha levemente curva
    const P = n.cam; if (!P?.length || n.guarda) return; n.semente ??= R() * 6.28; const fx = Math.sin(n.semente * 7.3) * 0.55, out = []; let ax = n.x, az = n.z; const livre = (x0, z0, x1, z1) => { const f = this.fora(v, { x: x1, z: z1 }), m = f ? v.mato?.m : v.mapa; return !!m && m.reta(x0, z0, x1, z1); };
    P.forEach(([x, z, tri], i) => { if (tri) { out.push([x, z, 1]); ax = x; az = z; return; } const d = Math.hypot(x - ax, z - az), nx = (z - az) / (d || 1), nz = -(x - ax) / (d || 1), k = Math.min(6, Math.floor(d / 6.5)); let cx = ax, cz = az; for (let j = 1; j <= k; j++) { const f = j / (k + 1), o = fx + rr(-0.5, 0.5), px = ax + (x - ax) * f + nx * o, pz = az + (z - az) * f + nz * o; if (livre(cx, cz, px, pz) && livre(px, pz, x, z)) { out.push([px, pz]); cx = px; cz = pz; } } if (i < P.length - 1) { const px = x + nx * fx, pz = z + nz * fx, q = P[i + 1]; if (livre(cx, cz, px, pz) && livre(px, pz, q[0], q[1])) { out.push([px, pz]); ax = px; az = pz; return; } } out.push([x, z]); ax = x; az = z; }); n.cam = out;
  }
  encontros(v) { // quem se cruza acena, faz que sim ou para um instante para conversar
    const pl = this.G.pl; for (const E of [...this.encs]) { const { a, b, L } = E; if (E.v !== v || a.enc !== b || b.enc !== a || [a, b].some((n) => n.fase !== 'indo' || n.oculto || v.papo?.n === n) || this.perigo(v) || E.i >= L.length && v.t > E.prox) { for (const n of [a, b]) if (n.enc) { n.enc = null; n.encT = v.t + rr(35, 80); } this.encs.splice(this.encs.indexOf(E), 1); continue; } if (v.t < E.prox || E.i >= L.length) continue; const n = E.i % 2 ? b : a, s = L[E.i++]; E.prox = v.t + v.dizer(n, s, { gesto: 1, humor: 0.5 }) + 0.3; if (E.i === L.length && R() < 0.5) v.depois(0.8, () => { if (n.enc) v.gesto(n === a ? b : a, 'ri'); }); }
    if (v.papo || v.fes || this.perigo(v)) return; const A = v.npcs.filter((n) => n.fase === 'indo' && !n.oculto && !n.corre && !n.enc && !n.g && !n.guarda && !n.eco && n.cam && v.t > (n.encT || 0) && n.d < 45); for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j], d = dist(a, b); if (d > 2.6 || a.enc || b.enc || a.par === b.id || b.par === a.id || Math.abs(ang(rumo(a, b) - a.yaw)) > 1.2 || Math.abs(ang(rumo(b, a) - b.yaw)) > 1.2) continue; a.encT = b.encT = v.t + rr(12, 30); const x = R(); if (x < 0.36 && this.encs.length < 3 && !a.levando && !b.levando && dist(a, pl.pos) < 40) { a.enc = b; b.enc = a; this.encs.push({ v, a, b, i: 0, L: sort(PASSA), prox: v.t + 0.5 }); } else { a.espia = b; b.espia = a; a.espiaAte = b.espiaAte = v.t + 1.8; if (x < 0.6) v.gesto(R() < 0.5 ? a : b, 'acena', 1.25); else for (const n of [a, b]) if (n.p) n.p.viver().sim = 0.8; } }
  }
  mania(v, n, l) { const q = l.filter((c) => c !== n.mania && !v.npcs.some((o) => o !== n && (o.g?.clip || o.mania) === c && v.t < (o.maniaU || 0) && dist(o, n) < 14)); if (!q.length) return; n.mania = sort(q); n.maniaU = v.t + 7; v.gesto(n, n.mania, rr(0.88, 1.1)); } // vizinhos não repetem o mesmo gesto
  manias(v) { // pequenas pausas e olhares: ninguém anda feito boneco de corda
    for (const n of v.npcs) { if (n.oculto || n.dentro || n.g || n.eco || n.enc || n.d > 50 || n.falaAte > v.t || v.papo?.n === n || v.t < (n.maniaT || 0)) continue; n.maniaT = v.t + rr(4, 13); const p = n.posto; if (n.fase === 'indo' && n.cam && !n.corre) { const o = v.npcs.find((q) => q !== n && !q.oculto && dist(q, n) < 6 && Math.abs(ang(rumo(n, q) - n.yaw)) < 1.3); if (o && R() < 0.6) { n.espia = o; n.espiaAte = v.t + rr(1, 2.2); } else if (!n.levando && !n.guarda && R() < 0.22) this.mania(v, n, ['olhalonge', 'coca', 'limpa', 'ajeita', 'enxuga']); } else if (n.fase === 'posto' && p && !p.senta && !p.prop && !p.arma && !n.guarda && !n.rei && p.tipo !== 'festa' && !p.saga && R() < 0.3) this.mania(v, n, ['coca', 'espreguica', 'ajeita', 'limpa', 'olhalonge', ...(p.roda?.l.length > 1 ? ['ri', 'ri'] : [])]); }
  }
  destravar(v) { // mede o avanço de verdade: quem empurra uma quina sem sair do lugar pula o ponto, depois passa por ela, depois desiste e vai fazer outra coisa
    for (const n of v.npcs) {
      if (!n.cam || n.fase !== 'indo' || n.oculto || n.dentro) { n.anc = null; continue; }
      const a = n.anc; if (!a || Math.hypot(a.x - n.x, a.z - n.z) > 1) { n.anc = { x: n.x, z: n.z, t: 0, k: 0 }; continue; } if (n.g || n.enc || n.pareia?.v < 0.4 || n.freio === 0 || n.falaAte > v.t || v.papo?.n === n) continue; /* parada com motivo não conta */ if ((a.t += 0.4) < 4) continue; a.t = 0; a.k++;
      if (n.cam.length === 1 && Math.hypot(n.cam[0][0] - n.x, n.cam[0][1] - n.z) < 0.85) n.cam = null; /* há alguém no ponto exato: já chegou */ else if (a.k === 1 && n.cam.length > 1) n.cam.shift(); else if (a.k < 4) n.livra = v.t + 2.5; else { n.anc = null; v.soltar(n); n.plano = null; n.cam = null; n.fase = 'livre'; n.ate = v.t + 0.5; }
    }
  }
  atualizar(dt) {
    { const v = this.G.vila, K = this.G.cerco; if (v?.r && K && !K.ativo && K.fogos.length && v.t > (this.baldeT || 0)) { this.baldeT = v.t + 12; if (K.fogos.some((F) => F.v === v) && !v.npcs.some((n) => n.plano?.nome === 'fogo')) this.baldes(v); } } // quem ia apagar foi interrompido: outros pegam os baldes
    const { G, M } = this, v = G.vila; if (!v?.r || !v.npcs.length || G.casas.ativo || G.valhalla?.ativo) return; if (v.pronta || v.r.id === 'hrafnvik') if (!v.mato?.ok && dist(G.pl.pos, v.centro) < 260) this.medir(v); if (G.mode !== 'play' || (this.t += dt) < 0.4) return; this.t = 0; if (M.noMar()) return; G.trilhas.atualizar(v); this.destravar(v); this.encontros(v); this.manias(v);
    if ((G.hora || 0) > 2.2 || G.clima?.molhado) for (const n of v.npcs) if (n.onde === 'mato' && n.fase === 'posto' && n.ate > v.t + 9) { n.ate = v.t + rr(1, 8); n.plano = null; } // escureceu ou choveu: volta para dentro
  }
}
