// Gente de rua: vendedores ambulantes, trapaceiros e espiões. Um de cada em cada reino, misturados ao povo.
import { ITENS, sinal, SLOTS } from './arsenal.js';
import * as T from '../vila/falas-lendas.js';
const R = Math.random, rr = (a, b) => a + R() * (b - a), sort = (l) => l[(R() * l.length) | 0], dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), NOMES = { hrafnvik: 'Hrafnvik', skogar: 'Skógarheim', vetrheim: 'Vetrheim', galdrheim: 'Galdrheim', eldmark: 'Eldmark' };
// quem é quem em cada reino: [personagem, nome, como aparece]
export const RUA = {
  hrafnvik: { ambulante: ['npcs-11', 'Skapti', 'Skapti, vendedor ambulante'], trapaceiro: ['npcs-19', 'Kalf', 'Kalf Dedos-Leves, relíquias'], espiao: ['npcs-06', 'Vigdis', 'Vigdis, viajante'] },
  skogar: { ambulante: ['npcs-15', 'Ottar', 'Ottar, vendedor ambulante'], trapaceiro: ['npcs-29', 'Refr', 'Refr Sorriso, relíquias'], espiao: ['npcs-21', 'Thorolf', 'Thorolf, viajante'] },
  galdrheim: { ambulante: ['npcs-15', 'Fjolnir', 'Fjolnir, vendedor ambulante'], trapaceiro: ['npcs-27', 'Loft', 'Loft Mão-de-Névoa, relíquias'], espiao: ['npcs-19', 'Hrani', 'Hrani, viajante'] },
  vetrheim: { ambulante: ['npcs-09', 'Geir', 'Geir, vendedor ambulante'], trapaceiro: ['npcs-21', 'Mani', 'Mani Três-Copos, relíquias'], espiao: ['npcs-18', 'Hildur', 'Hildur, viajante'] },
  eldmark: { ambulante: ['npcs-13', 'Bjarni', 'Bjarni, vendedor ambulante'], trapaceiro: ['npcs-27', 'Hroald', 'Hroald Boca-de-Mel, relíquias'], espiao: ['npcs-24', 'Asny', 'Asny, viajante'] },
};
const PAPEL = { ambulante: { serv: 'ambulante', oficio: 'ambulante' }, trapaceiro: { serv: 'trapaca', oficio: 'trapaceiro' }, espiao: { oficio: 'espiao' } };
export const gente = (r) => Object.entries(RUA[r]).map(([k, [id, nm, nt]]) => [id, { rua: k, trab: 'rua', nm, nt, nome: nm, nomeTodo: nt, ...PAPEL[k] }]);
export const OFICIO_RUA = { ambulante: T.FALA_AMBULANTE, trapaceiro: T.FALA_TRAPACEIRO, espiao: T.ESPIAO.comum.map((s) => s) };

export class Rua {
  constructor(G, M) { Object.assign(this, { G, M, gritoT: 8, segT: 0 }); G.rua = this; }
  get b() { return this.M.bolsa; }
  esp(r = this.M.casa) { return (this.b.espioes ||= {})[r] ||= { pistas: 0, volta: 0, visto: 0 }; }
  escolher(v, n, ja) { const q = n.rua === 'espiao' ? ['roda', 'taberna', 'fila', 'porta'] : ['roda', 'cliente', 'porta', 'carga'], l = v.postos.filter((p) => q.includes(p.tipo) && !p.dono && p !== n.antes && dist(p, v.centro) < 40); if (!l.length) return false; n.levando = n.rua === 'ambulante'; const p = sort(l); v.tomarPosto(n, p, rr(35, 70), ja); n.levando = n.rua === 'ambulante'; return true; }

  // ---------- ambulante ----------
  ambulante(n) { const b = this.b, k = Math.floor(this.G.save.time / 420) + this.M.casa.length * 7; if (n.dia !== k) { n.dia = k; const L = Object.values(ITENS).filter((i) => i.preco > 20 && i.preco < 380 && !i.raro).sort(() => R() - 0.5).slice(0, 3); if (R() < 0.14) L.push(sort(Object.values(ITENS).filter((i) => i.raro))); n.caixa = L.map((i) => i.id); } this.M.balcao(n, () => { const pl = this.G.pl, L = [{ nome: 'Hidromel forte', desc: 'recupera vida e fôlego', ouro: -this.M.preco(9), f: () => { pl.hp = pl.maxHp; pl.st = pl.maxSt; } }, { nome: '20 flechas', desc: `você tem ${b.flechas}`, ouro: -this.M.preco(15), f: () => { b.flechas += 20; this.G.save.flechas = b.flechas; } }]; for (const it of this.G.arsenal.venda(n.caixa)) { const f = it.f; it.ouro = Math.round(it.ouro * 1.1); L.push({ ...it, f: () => { f(); n.caixa = n.caixa.filter((i) => ITENS[i].nome !== it.nome); } }); } return [...L, ...this.G.arsenal.revenda().slice(0, 3)]; }); }

  // ---------- trapaceiro ----------
  trapaca(n) { n.falsos ||= Object.values(ITENS).filter((i) => i.preco > 400).sort(() => R() - 0.5).slice(0, 3).map((i) => i.id); this.M.balcao(n, () => n.falsos.map((i) => { const d = ITENS[i]; return { item: i, nome: d.nome, desc: `${SLOTS[d.slot][0].toLowerCase()}: ${sinal(d)}. Legítima, palavra de honra`, ouro: -Math.round(d.preco * 0.14), f: () => { const x = this.G.arsenal.ganhar(i, { falso: 7 + ((R() * 6) | 0), de: this.M.casa, pago: Math.round(d.preco * 0.14) }); this.b.veste[d.slot] = x.u; this.G.arsenal.aplicar(); n.falsos = n.falsos.filter((q) => q !== i); this.b.golpe = { r: this.M.casa, v: x.pago }; } }; }).concat(n.falsos.length ? [] : [{ nome: 'Acabou tudo', desc: 'volte amanhã, freguês', ouro: 0, livre: ' ', f() {} }])); }
  copos(n, v) { const { G } = this, D = G.lacos, larga = () => { n.escolhas = null; }; if (this.b.ouro < 10) return; const bola = (R() * 3) | 0, limpo = R() < 0.35, joga = (i) => () => { larga(); if (this.b.ouro < 10) return; this.b.ouro -= 10; const ganha = i === bola && (limpo || R() < 0.45); D.dialogo(v, n, ['O da esquerda.', 'O do meio.', 'O da direita.'][i], ganha ? T.COPOS.ganha : T.COPOS.perde, { humor: ganha ? -0.1 : 0.9, fim: () => { if (ganha) this.M.ganhar(20, 'Os copos pagaram'); else G.audio.moeda(); this.M.keep(); } }); };
    D.dialogo(v, n, 'Está bem. Uma rodada.', T.COPOS.chama, { humor: 0.8, fim: () => { n.escolhas = [{ t: 'O da esquerda', f: joga(0) }, { t: 'O do meio', f: joga(1) }, { t: 'O da direita', f: joga(2) }, { t: 'Segurar a mão dele', f: () => { larga(); D.dialogo(v, n, T.COPOS.flagra, limpo ? T.COPOS.limpo : T.COPOS.pego, { humor: -1, meu: 'fora', gesto: limpo ? 'fora' : 'medo', fim: () => { if (limpo) { v.marcar(n, -10); G.hud.nota('Desta vez ele jogou limpo', false); } else { this.M.ganhar(30, 'O dinheiro dos copos'); D.feito('flagrou', n); n.falsos = []; } this.M.keep(); } }); } }]; v.depois(22, larga); } }); }

  // ---------- espião ----------
  pista(v) { const e = this.esp(v.r.id); if (e.volta > this.G.save.time || e.pistas > 0) return null; e.pistas = 1; e.p ??= (R() * T.ESPIAO.pistas.length) | 0; setTimeout(() => this.G.hud.nota('Há um espião na cidade. Converse com viajantes e acuse quem mentir', true), 3500); return T.ESPIAO.aviso.replace('{pista}', T.ESPIAO.pistas[e.p]); }
  acusar(n, v) {
    const { G } = this, D = G.lacos, e = this.esp(v.r.id), S = T.ESPIAO; if (n.rua !== 'espiao') { e.pistas = Math.max(0, e.pistas - 1); return D.dialogo(v, n, S.acusa, S.errado, { humor: -1, meu: 'fora', gesto: 'fora', fim: () => { v.marcar(n, -14); v.fecharPapo(); } }); } if (e.pistas < 2) return D.dialogo(v, n, S.acusa, S.nega, { humor: -0.4, meu: 'fora', fim: () => { v.marcar(n, -4); G.hud.nota('Falta prova. Puxe conversa e preste atenção', false); } });
    const de = NOMES[sort(Object.keys(NOMES).filter((k) => k !== v.r.id))], larga = () => { n.escolhas = null; }, some = () => { e.volta = G.save.time + 900; e.pistas = 0; e.visto = 0; e.p = undefined; v.fecharPapo(); v.depois(2.5, () => { n.sumidoAte = v.t + 900; D.arrumar(v); }); this.M.keep(); };
    D.dialogo(v, n, S.acusa, S.confessa.replace('{r}', de), { humor: -0.8, fim: () => { n.escolhas = [{ t: 'Entregar aos guardas', f: () => { larga(); D.dialogo(v, n, 'Guardas! Este aqui é espião!', S.preso, { humor: -1, meu: 'fora', fim: () => { D.feito('espiao', n); v.honra(5); this.M.ganhar(90, 'O trono agradece'); some(); } }); } }, { t: 'Aceitar 70 de ouro e calar', f: () => { larga(); D.dialogo(v, n, 'Eu não vi nada.', S.suborno, { humor: 0.4, fim: () => { D.feito('vendido'); this.M.ganhar(70, S.vende.replace('{r}', de)); G.frota.delatado = true; some(); } }); } }]; } });
  }

  // ---------- o que dá para dizer ----------
  opcoes(n, v) {
    const L = [], e = this.b.espioes?.[v.r.id]; if (n.rua === 'trapaceiro') { if (this.b.golpe?.r === v.r.id && this.b.golpeado) L.push({ t: 'Cobrar a peça falsa', f: () => this.G.lacos.dialogo(v, n, T.FALSO.cobra, T.FALSO.devolve, { humor: -0.9, meu: 'fora', gesto: 'medo', fim: () => { const o = this.b.golpe.v; this.b.golpe = null; this.b.golpeado = 0; this.M.ganhar(o + 10, 'Seu ouro de volta, com juros'); } }) }); if (this.b.ouro >= 10) L.push({ t: 'Jogar os copos (10)', f: () => this.copos(n, v) }); }
    if (e?.pistas > 0 && e.volta <= this.G.save.time && (n.rua || n.livre)) L.push({ t: 'Acusar de espionagem', f: () => this.acusar(n, v) }); return L;
  }
  conversou(n, v) { if (n.rua !== 'espiao') return; const e = this.esp(v.r.id); if (e.volta > this.G.save.time) return; if (++e.pistas === 2) setTimeout(() => this.G.hud.nota(`${n.nome} faz perguntas demais. Acuse, se tiver coragem`, true), 5000); }
  atualizar(dt) {
    const { G, M } = this, v = G.vila; if (G.mode !== 'play' || !v?.r || !v.npcs.length || M.noMar()) return; this.gritoT -= dt; if (this.gritoT < 0) { this.gritoT = rr(12, 26); const n = sort(v.npcs.filter((x) => ['ambulante', 'trapaceiro'].includes(x.rua) && !x.oculto && ['posto', 'indo'].includes(x.fase) && dist(x, G.pl.pos) < 22)); if (n && !v.papo && !v.fes && !v.crime.n && v.alarme < v.t) v.dizer(n, sort(n.rua === 'ambulante' ? T.PREGAO : T.PREGAO_FALSO), { humor: 0.8, gesto: 1 }); }
    if ((this.segT += dt) < 2) return; const d = this.segT; this.segT = 0; const e = this.esp(v.r.id), t = G.save.time; if (e.volta > t || dist(G.pl.pos, v.centro) > 60) return; e.visto += d; const n = v.npcs.find((x) => x.rua === 'espiao'); if (!n || n.oculto || e.visto < 600 || v.papo?.n === n) return; e.volta = t + 700; e.visto = e.pistas = 0; n.sumidoAte = v.t + 700; G.lacos.arrumar(v); G.frota.delatado = true; G.hud.nota(T.ESPIAO.some, false);
  }
}
