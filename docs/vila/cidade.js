// Vida de cidade: rei que anda entre o povo, audiências, negócios, festas, abordagens e traição. Vale para os cinco reinos.
import { Vila, sort, dist, rumoDe, ang, R } from './vila.js';
import * as C from './falas-corte.js';
const rr = (a, b) => a + R() * (b - a);

export class Cidade extends Vila {
  // ---------- postos dos negócios, da corte e da festa ----------
  montarCidade(U, posto, centro, id) {
    this.U = U; this.idReino = id; this.raioV = U.raio; const para = (q, a) => rumoDe(q, a);
    for (const [tipo, N] of Object.entries(U.negocios)) {
      const cli = { x: (N.vend.x + N.cli.x) / 2, z: (N.vend.z + N.cli.z) / 2, l: [], prox: 0, i: 0, neg: tipo }; this.rodas.push(cli); N.roda = cli; cli.papos = (l) => this.papoNegocio(cli, l); cli.ordem = (l) => this.ordemNegocio(cli, l);
      posto('n_' + tipo, N.vend.x, N.vend.z, N.vend.yaw, N.vend.acoes, { roda: cli, ...N.vend.op }); posto('cliente', N.cli.x, N.cli.z, N.cli.yaw, ['ouve', 'cintura', 'conversa2'], { roda: cli, neg: tipo });
      if (N.ajud) posto('ajudante', N.ajud.x, N.ajud.z, N.ajud.yaw, ['martela'], { prop: 'martelo', som: 'lenha' }); const mesas = new Map();
      for (const b of N.bancos) { const k = b.mesa.x.toFixed(1); let q = mesas.get(k); if (!q) { q = { x: b.mesa.x, z: b.mesa.z, l: [], prox: 0, i: 0, taberna: 1 }; mesas.set(k, q); this.rodas.push(q); } posto('taberna', b.x, b.z, b.yaw, ['sentado_bebe', 'sentado', 'sentado_fala'], { senta: true, prop: 'caneca', roda: q }); }
    }
    for (const b of U.bonecos || []) posto('treino', b.x + Math.sin(b.yaw) * 1.25, b.z + Math.cos(b.yaw) * 1.25, b.yaw + Math.PI, ['ataque1'], {}); if (U.poco) { const a = para(U.poco, centro), b = (U.poco.r || 1.05) + 0.55; posto('carga', U.poco.x + Math.sin(a) * b, U.poco.z + Math.cos(a) * b, a + Math.PI, ['colhe']); }
    const A = U.audiencia, aud = this.aud = { x: A.x, z: A.z, l: [], prox: 0, i: 0, corte: 1, papos: (l) => (l.some((n) => n.rei) && l.length > 1 ? sort(C.AUDIENCIA) : null), ordem: (l) => [l.find((n) => !n.rei), l.find((n) => n.rei)], fim: (l) => this.fimAudiencia(l) }; this.rodas.push(aud);
    posto('trono', U.trono.x, U.trono.z, U.trono.yaw, ['sentado', 'sentado', 'sentado_fala'], { senta: true, sobeY: 0.4, roda: aud }); posto('audiencia', A.pede.x, A.pede.z, U.trono.yaw + Math.PI, ['ouve', 'parado'], { roda: aud }); for (const f of A.fila) posto('fila', f.x, f.z, para(f, U.trono), ['ouve', 'cintura', 'parado']); for (const g of U.guardas) posto('guarda', g.x, g.z, g.yaw, ['parado', 'parado', 'ouve'], { guarda: true, corte: true });
    { const p = U.passeio, Q = { x: p.x, z: p.z, l: [], prox: 0, i: 0, corte: 2, papos: (l) => (l.some((n) => n.rei) ? sort(C.CONSELHO) : null), ordem: (l) => [l.find((n) => n.rei), l.find((n) => !n.rei)] }; this.rodas.push(Q); posto('conselho', p.x, p.z, U.trono.yaw - 0.8, ['ouve', 'cintura', 'parado'], { roda: Q }); }
    // onde cada um fica na festa: em volta do fogo, de frente para o rei
    const a0 = Math.atan2(U.trono.x - centro.x, U.trono.z - centro.z), solo = (x, z) => { const k = this.mapa.cel(x, z); return k >= 0 && !this.mapa.b[k]; }; this.lugarRei = { tipo: 'festa', rei: true, x: centro.x + Math.sin(a0) * 4.7, z: centro.z + Math.cos(a0) * 4.7, yaw: a0 + Math.PI, acoes: ['brinda', 'cintura'], prop: 'caneca', dono: null }; this.lugares = [];
    for (const [r, n] of [[4.8, 12], [6.1, 16], [8.9, 22]]) for (let k = 0; k < n; k++) { const a = a0 + (k + 0.5) / n * 6.283 + r, x = centro.x + Math.sin(a) * r, z = centro.z + Math.cos(a) * r; if (!solo(x, z) || Math.hypot(x - this.lugarRei.x, z - this.lugarRei.z) < 1.7) continue; const danca = r < 6.5 && k % 2 === 0; this.lugares.push({ tipo: 'festa', x, z, yaw: para({ x, z }, r > 8 ? this.lugarRei : centro), acoes: danca ? ['danca', 'danca', 'palma', 'brinda'] : ['brinda', 'palma', 'brinda', 'ouve'], prop: danca ? undefined : 'caneca', dono: null, danca }); }
  }
  papoNegocio(r, l) { if (l.some((n) => n.rei)) return sort([...(C.VISITA[r.neg] || []), ...C.VISITA.geral]); if (l.length > 1 && R() < 0.6 && C.BALCAO[r.neg]) return sort(C.BALCAO[r.neg]); return null; }
  ordemNegocio(r, l) { const rei = l.find((n) => n.rei), v = l.find((n) => n.posto?.tipo === 'n_' + r.neg), o = l.find((n) => n !== v && n !== rei); return rei ? [rei, v || o] : v && o ? [o, v] : [...l].slice(0, 2); }

  genero(s) { // Skógarheim tem rainha
    this.rainha ??= this.npcs.find((n) => n.rei || n.reiDeFato)?.sx === 'f'; if (!this.rainha || !/\brei\b/i.test(s)) return s; for (const [a, b] of [['meu rei', 'minha rainha'], ['ao rei', 'à rainha'], ['do rei', 'da rainha'], ['O rei velho', 'A rainha velha'], ['o rei velho', 'a rainha velha'], ['o rei', 'a rainha'], ['O rei', 'A rainha'], ['Um rei', 'Uma rainha'], ['um rei', 'uma rainha'], ['rei do gelo', 'rei do gelo']]) s = s.replace(new RegExp(a + '(?! do gelo)\\b', 'g'), b); return s;
  }
  dizer(n, s, o) { return super.dizer(n, this.genero(s), o); }

  // ---------- rei, guarda e povo ----------
  escolher(n, ja) {
    if (n.sua) return this.G.povoado.escolher(this, n, ja); if (n.portao) return this.tomarPosto(n, n.portao, rr(60, 120), ja); if (n.campo) return this.G.campo.escolher(this, n, ja); if (!ja && !n.guarda && !n.cacador && !n.eco && this.r && this.G.rotina && this.G.cerco?.em(this)) { n.fase = 'livre'; n.ate = this.t + 1; return this.fugir(n, this.G.cerco.ativo.p); } if (this.fes && !n.cacador && n.plano?.nome !== 'fogo' && n.fase !== 'lei' && !(n.guarda && !n.escolta) && !n.cavaloC && this.lugarFesta(n)) return; /* quem puxa cavalo assiste do canto, não entra na dança com o bicho */
    if (this.G.lida?.escolher(this, n, ja)) return; n.plano = null; if (n.rua && this.G.rua?.escolher(this, n, ja)) return; if (n.rei) return this.agenda(n, ja); if (n.conselheiro) return this.intriga(n, ja);
    if (n.trab && !n.guarda && n.trab !== 'livre' && String(n.trab).startsWith('n_') && (ja || n.turno % 4 !== 3)) { n.turno = (n.turno || 0) + 1; const p = this.postos.find((q) => q.tipo === n.trab && (!q.dono || q.dono === n)); if (p) return this.tomarPosto(n, p, rr(80, 150), ja); }
    if (n.livre && R() < 0.72) { const l = this.postos.filter((q) => ['taberna', 'treino', 'ajudante'].includes(q.tipo) && !q.dono); if (l.length) { const t = l.filter((q) => q.tipo === 'taberna'); return this.tomarPosto(n, sort(t.length && R() < 0.75 ? t : l), rr(35, 80), ja); } }
    super.escolher(n, ja);
  }
  fugir(n, de) { if (n.campo || n.eco || n.oculto || !this.r || !this.G.rotina) return super.fugir(n, de); this.G.rotina.abrigar(this, n, de); }
  tomarPosto(n, p, dura, ja) { this.soltar(n); n.antes = p; n.levando = false; n.posto = p; p.dono = n; n.fase = 'indo'; n.dura = dura; if (ja) { n.x = p.x; n.z = p.z; n.y = this.altura(n.x, n.z); this.chegar(n); n.ate = this.t + R() * n.dura; } else this.irPara(n, p.x, p.z, n.pressa); }
  agenda(n, ja) { // trono, audiências e passeio pela cidade
    const trono = this.postos.find((q) => q.tipo === 'trono'), volta = (n.voltas = (n.voltas || 0) + 1); if (ja || volta % 4 === 1 || (this.G.hora || 0) > 2.5) { this.tomarPosto(n, trono, rr(60, 110), ja); if (ja) n.ate = this.t + rr(18, 45); return; }
    const l = this.postos.filter((q) => (q.tipo === 'cliente' && q.neg) || q.tipo === 'conselho').filter((q) => q !== n.antes && (!q.dono || q.dono.fase === 'indo') && (q.tipo === 'conselho' || this.postos.some((v) => v.tipo === 'n_' + q.neg && v.dono?.fase === 'posto'))); if (!l.length) return this.tomarPosto(n, trono, rr(50, 90)); const p = sort(l); if (p.dono) { const o = p.dono; this.soltar(o); o.fase = 'livre'; o.ate = this.t + 1; } this.tomarPosto(n, p, rr(24, 36));
  }
  intriga(n, ja) { const l = this.postos.filter((q) => ['conselho', 'roda', 'fila', 'taberna'].includes(q.tipo) && !q.dono); if (!l.length) { n.fase = 'livre'; n.ate = this.t + 6; return; } this.tomarPosto(n, sort(l), rr(30, 60), ja); }
  corte(dt) { // reverências, escolta e audiências
    const rei = this.rei = this.npcs.find((n) => n.rei && !n.oculto); if (!rei || this.t < (this.corteT || 0)) return; this.corteT = this.t + 0.35; const senta = rei.posto?.tipo === 'trono' && rei.fase === 'posto', calmo = !this.crime.n && this.alarme < this.t && !this.fes;
    if (calmo) for (const n of this.npcs) if (n !== rei && !n.oculto && n.d < 60 && !n.g && ['posto', 'indo', 'livre'].includes(n.fase) && this.papo?.n !== n && this.t > (n.reverT || 0) && dist(n, rei) < (senta ? 2.6 : 3.8)) { n.reverT = this.t + 70; n.olha = rei; if (n.guarda || n.posto?.senta || n.posto?.prop) { if (n.p) n.p.viver().sim = 1; continue; } this.gesto(n, 'reverencia'); if (n.fase === 'indo') n.yaw = rumoDe(n, rei); if (R() < 0.45 && n.falaAte < this.t) this.dizer(n, sort(C.MAJESTADE), { humor: 0.4 }); if (R() < 0.4) this.depois(1.5, () => { if (!senta && !rei.g && rei.falaAte < this.t) { this.dizer(rei, sort(C.REI_ACENA), { humor: 0.6 }); if (rei.p) rei.p.viver().sim = 1; } }); }
    let e = this.npcs.find((n) => n.escolta && n.fase !== 'caido'); if (!e) { e = this.npcs.find((n) => n.guarda && !n.portao && !n.milicia && n.fase !== 'caido'); if (e) e.escolta = true; }
    if (e && e.fase !== 'lei' && calmo) { if (!senta && dist(e, rei) < 60) { if (e.fase !== 'segue') { this.soltar(e); e.fase = 'segue'; e.g = null; } const a = rei.yaw + 2.5, x = rei.x + Math.sin(a) * 1.7, z = rei.z + Math.cos(a) * 1.7, d = Math.hypot(e.x - x, e.z - z); if (d > 1.3) this.irPara(e, x, z, d > 7); else if (!e.cam) e.yaw += ang(rei.yaw - e.yaw) * 0.4; } else if (e.fase === 'segue') { const p = this.postos.find((q) => q.corte && q.tipo === 'guarda' && !q.dono); if (p) this.tomarPosto(e, p, 60); else { e.fase = 'livre'; e.ate = 0; } } }
    if (senta && calmo && this.t > (this.audT ||= this.t + 10) && this.papo?.n !== rei) { this.audT = this.t + rr(26, 45); const p = this.postos.find((q) => q.tipo === 'audiencia'); if (p && !p.dono) { const l = this.npcs.filter((n) => !n.rei && !n.guarda && !n.cacador && !n.campo && !n.conselheiro && !n.oculto && !this.preso(n) && ['posto', 'livre'].includes(n.fase) && !String(n.trab).startsWith('n_')); if (l.length) { const n = sort(l); this.tomarPosto(n, p, 40); rei.ate = Math.max(rei.ate, this.t + 45); } } }
  }
  fimAudiencia(l) { const n = l.find((x) => !x.rei), rei = l.find((x) => x.rei); if (!n || !rei) return; this.gesto(n, R() < 0.75 ? 'reverencia' : 'festeja'); n.humor = 0.8; n.humorAte = this.t + 4; n.reverT = this.t + 90; n.ate = this.t + 1.9; }

  // ---------- festa ----------
  lugarFesta(n) { if (n.guarda) return false; let p; if (n.rei) p = this.lugarRei; else { p = n.lugar && !n.lugar.dono ? n.lugar : null; if (!p) { const l = this.lugares.filter((q) => !q.dono); if (!l.length) { const b = this.postos.filter((q) => q.tipo === 'banco' && !q.dono); if (!b.length) return false; p = sort(b); } else p = l.filter((q) => q.danca).length && R() < 0.5 ? sort(l.filter((q) => q.danca)) : sort(l); } } n.lugar = p; n.pressa = dist(n, p) > 16; this.tomarPosto(n, p, 99); n.pressa = false; return true; }
  festejar(motivo, { dono } = {}) {
    if (this.fes || this.crime.n || this.alarme > this.t || !this.lugares?.length) return false; const rei = this.npcs.find((n) => n.rei && !n.oculto); if (!rei || rei.fase === 'caido') return false; this.fecharPapo(); const M = C.FESTA[motivo] || C.FESTA.colheita; this.fes = { motivo, M, dono, ini: this.t, etapa: 0, prox: this.t + 4, musica: false, i: 0 }; this.G.audio.horn(); for (const r of this.rodas) { r.papo = null; r.falante = null; } for (const n of this.npcs) if (!n.oculto && !n.cacador && !['caido', 'foge', 'lei', 'aborda'].includes(n.fase) && !(n.guarda && !n.escolta)) { n.g = null; n.olha = null; if (n.escolta) continue; this.escolher(n); } this.G.lacos?.anuncio(this, M); return true;
  }
  festa() { // ritmo da festa: chegada, discurso, brinde, dança, segundo brinde e despedida
    const f = this.fes; if (!f) return; const rei = this.npcs.find((n) => n.rei && !n.oculto), pl = this.G.pl; if (!rei || this.crime.n || this.alarme > this.t || rei.fase === 'caido') return this.fimFesta(true); if (this.t < f.prox) return; const perto = this.npcs.filter((n) => n.fase === 'posto' && n.posto?.tipo === 'festa' && !n.rei), viva = (d = 0) => perto.forEach((n) => this.depois(d + R() * 0.5, () => { if (n.fase === 'posto' && !n.posto?.senta) this.gesto(n, 'festeja'); n.humor = 1; n.humorAte = this.t + 4; }));
    if (f.etapa === 0) { if ((rei.fase === 'posto' && rei.posto === this.lugarRei && perto.length > 5) || this.t - f.ini > 26) { f.etapa = 1; perto.forEach((n) => { n.olha = rei; }); } else f.prox = this.t + 0.6; return; }
    if (f.etapa === 1) { const L = f.M.fala; if (f.i < L.length) { let s = L[f.i++].replaceAll('{reino}', this.nomeReino).replaceAll('{heroi}', this.G.lacos?.titulo?.() || 'forasteiro'); s = s[0].toUpperCase() + s.slice(1); const d = this.dizer(rei, s, { prio: 4, gesto: 1, humor: 0.6 }); f.prox = this.t + d + 0.3; if (f.i === L.length) { this.gesto(rei, 'festeja'); viva(d); this.depois(d, () => this.G.audio.povo?.(1)); } return; } f.etapa = 2; f.musica = true; f.prox = this.t + 3; f.fimDanca = this.t + 34; perto.forEach((n) => { n.olha = null; }); return; }
    if (f.etapa === 2) { if (this.t > f.fimDanca) { f.etapa = 3; f.prox = this.t; f.musica = false; return; } const n = sort(perto); f.prox = this.t + rr(3, 6); if (n) { this.dizer(n, sort(dist(n, pl.pos) < 9 && this.rel(n) > 10 && R() < 0.6 ? C.GRITO_HEROI : C.GRITO), { humor: 1 }); if (!n.posto.senta) this.gesto(n, 'festeja'); if (R() < 0.35) { viva(0.3); this.G.audio.povo?.(0.6); } } return; }
    if (f.etapa === 3) { const d = this.dizer(rei, sort(C.FIM_FESTA), { prio: 4, gesto: 1, humor: 0.7 }); viva(d); this.depois(d, () => this.G.audio.povo?.(0.8)); f.etapa = 4; f.prox = this.t + d + 2.5; return; } this.fimFesta();
  }
  fimFesta(cortada) { const f = this.fes; this.fes = null; for (const n of this.npcs) { n.olha = null; if (n.posto?.tipo === 'festa' && !['caido', 'foge', 'lei'].includes(n.fase)) { n.ate = this.t + R() * 6; if (n.fase !== 'posto') { this.soltar(n); n.fase = 'livre'; } } } if (f) this.G.lacos?.festaAcabou(this, f, cortada); }

  // ---------- quem vem falar com o jogador ----------
  abordar(n, f, { corre = true, dura = 30 } = {}) { if (this.papo?.n === n) this.fecharPapo(); this.soltar(n); n.g = null; n.fase = 'aborda'; n.abF = f; n.abAte = this.t + dura; n.abC = corre; n.recam = 0; this.abordando = n; }
  decidir(n) {
    if (n.dentro) return this.G.rotina.espera(this, n); if (n.fase === 'segue' || n.fase === 'briga' || n.fase === 'cata') return; if (n.fase === 'aborda') { const p = this.G.pl.pos, d = dist(n, p); if (this.t > n.abAte || this.crime.n || this.alarme > this.t || this.G.mundo.noMar()) { n.fase = 'livre'; n.ate = 0; this.abordando = null; return; } if (d < 2.1) { n.cam = null; n.fase = 'livre'; n.ate = this.t + 6; n.notaAte = this.t + 6; this.abordando = null; const f = n.abF; n.abF = null; f(n); } else if (this.t > n.recam) { n.recam = this.t + 0.6; const a = rumoDe(p, n); this.irPara(n, p.x + Math.sin(a) * 1.5, p.z + Math.cos(a) * 1.5, n.abC && d > 6); } return; }
    super.decidir(n);
  }
  abrirPapo(n, etapa = 1) { this.fecharPapo(); this.papo = { n, etapa, ini: this.t, ocupado: this.t, serv: n.serv, usou: true, gente: [n] }; n.pausa = this.t + 20; }
  atualizar(dt, camera) { if (dt) { const a = this.abordando; if (a && (a.fase !== 'aborda' || this.t > a.abAte + 2)) { if (a.fase === 'aborda' && !a.dentro) { a.fase = 'livre'; a.ate = 0; } this.abordando = null; } /* fugiu ou entrou em casa no caminho: outro pode vir */ this.corte(dt); this.festa(); } super.atualizar(dt, camera); }
  contarSaga() { if (this.fes) { this.saga = null; return; } super.contarSaga(); }
}
