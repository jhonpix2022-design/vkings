// Moradores da vila de um amigo: quem mora lá trabalha no jogo do dono; aqui só repetimos onde cada um está e o que faz.
// O dono conta duas coisas: quem são e onde ficam as oficinas (campo j, muda raramente) e onde cada um está agora (campo u, duas vezes por segundo).
// Tudo o que chega vem de outra máquina: só entra o que o jogo conhece, com número dentro do limite.
import { soloAt } from '../world.js'; import { TIPOS } from '../cenario/minhasobras.js'; import { POR_ID } from '../chars/catalogo.js'; import { ACOES_VILA, UMA } from '../vila/vila.js';
import { VAGAS, OFICIOS, GENTE, TROPA, LIMITE } from './povoado.js';
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rumo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), ang = (d) => Math.atan2(Math.sin(d), Math.cos(d)), sort = (l) => l[(Math.random() * l.length) | 0], r1 = (v) => Math.round(v * 10) / 10;
const num = (v, a, b, p = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : p), txt = (s, n) => (typeof s === 'string' ? s.replace(/[\p{C}<>]/gu, '').trim().slice(0, n) : ''), lista = (v) => (Array.isArray(v) ? v : []);
const CANTOS = { fogo: 2.9, dep: 2.1, lenha: 1.7, pedra: 1.8, ferro: 1.7 }, NC = Object.keys(CANTOS), NO = Object.keys(OFICIOS), MAO = [null, { prop: 'caixa' }, { prop: 'caneca' }, { prop: 'martelo' }, { prop: 'vassoura' }, { arma: 'machado_02' }], SOM = { ferreiro: 'forja', pedreiro: 'pedra', lenhador: 'lenha' };
const FALA = { lida: ['Aqui é {v}. Quem manda é {d}, mas quem carrega sou eu.', 'Amigo de {d} é bem-vindo em {v}.', 'Se veio ajudar, tem trabalho. Se veio olhar, também pode.', '{d} fala de você. Coisa boa, quase sempre.'], guarda: ['Estou de olho. Amigo de {d} passa.', '{v} é terra de {d}. Entre em paz.', 'Pode andar por {v}. Só não mexa no depósito.'] };

export class Vizinhos {
  constructor(G, K, povo, touch) { Object.assign(this, { G, K, povo, touch, V: null, t: 0, contaT: 0 }); G.vizinhos = this; }
  // ---------- o que eu conto da minha vila ----------
  retrato(d) {
    const { G, povo } = this, P = povo.P; if (G.alem) { d.j = d.u = null; return; } if (G.casas?.ativo && this.eu) { d.j = this.eu.j; d.u = this.eu.u; return; } // dentro de casa a vila para, mas não some para quem está lá fora
    if (!P || !P.gente.length) { this.eu = null; return; } if (this.eu && this.eu.P === P && G.J_agora() - this.contaT < 0.5) { d.j = this.eu.j; d.u = this.eu.u; return; } this.contaT = G.J_agora(); const v = P.v, L = P.gente.filter((n) => !n.vai), D = povo.dep(v);
    const j = [v.nome, L.map((n) => [n.sua.k, n.sua.i, n.sua.n, NO.indexOf(n.sua.o)]), P.cantos.map((c) => [NC.indexOf(c.tipo), c.x, c.z]), ['madeira', 'pedra', 'telha'].map((k) => Math.min(9, Math.ceil(D[k] / 7)))];
    const u = L.map((n) => { const uma = UMA.has(n.clip), q = n.levando && n.fase === 'indo' ? { prop: 'caixa' } : n.fase === 'posto' ? n.quer : null, m = q ? MAO.findIndex((o) => o && o.prop === q.prop && o.arma === q.arma) : 0; if (uma && n.ini !== n.iniE) { n.iniE = n.ini; n.vezE = ((n.vezE || 0) + 1) % 100; } return [n.sua.k, r1(n.x), r1(n.z), r1(ang(n.yaw)), Math.max(0, ACOES_VILA.indexOf(n.clip)), Math.max(0, m), n.recolhido ? 1 : 0, uma ? n.vezE || 0 : 0]; });
    this.eu = { P, j, u }; d.j = j; d.u = u;
  }
  // ---------- o que chega ----------
  ler(a) { // confere e guarda o recado do amigo
    if (a.povoB === a.povoJ && a.povo !== undefined) return a.povo; a.povoB = a.povoJ; const j = lista(a.povoJ); if (j.length < 4) return a.povo = null; const sis = this.G.elenco?.sis, us = new Set();
    const gente = lista(j[1]).slice(0, LIMITE).map((q) => { if (!Array.isArray(q)) return null; const k = num(q[0], 0, 1e6) | 0, o = NO[num(q[3], 0, NO.length - 1) | 0], L = o === 'guarda' ? TROPA : GENTE; if (us.has(k) || !L.includes(q[1]) || !POR_ID.has(q[1]) || (sis && !sis.corpoDe(q[1]))) return null; us.add(k); return { k, i: q[1], n: txt(q[2], 16) || 'Viking', o, s: POR_ID.get(q[1]).sexo === 'f' ? 'f' : 'm' }; }).filter(Boolean);
    const cantos = [], tem = new Set(); for (const c of lista(j[2]).slice(0, 8)) { const t = Array.isArray(c) && NC[num(c[0], 0, 4) | 0], x = num(c?.[1], -4000, 4000, NaN), z = num(c?.[2], -4000, 4000, NaN); if (!t || tem.has(t) || !(soloAt(x, z) > 0.5)) continue; tem.add(t); cantos.push({ tipo: t, x, z, r: CANTOS[t], y: soloAt(x, z) }); }
    return a.povo = { nome: txt(j[0], 18) || 'uma vila', gente, cantos, pilha: [0, 1, 2].map((i) => num(lista(j[3])[i], 0, 9) | 0) };
  }
  perto() { // a vila de amigo mais próxima, já com as casas de pé
    const { G, K } = this, p = G.pl.pos; let m = null, md = 150; for (const a of G.juntos?.amigos.values() || []) { const O = a.obrasQ; if (!O?.length || !a.povoJ || !this.ler(a)?.gente.length) continue; const vale = O.filter((q) => !q.nao); if (!vale.length) continue; const d = Math.min(...vale.map((q) => dist(q, p))) - (this.V?.a === a ? 30 : 0); if (d < md && vale.every((q) => K.vivas.has(q) || dist(q, p) > 90)) { md = d; m = a; } } return m;
  }
  cenario(V) { // fogueira, depósito, oficinas e chão pisado, iguais aos do dono
    const { K, povo } = this, C = V.C = { solto: [], circ: [], fires: [], fumos: [], cantos: V.a.povo.cantos, gPilha: null, dep: V.a.povo.cantos.find((c) => c.tipo === 'dep') }, O = V.a.obrasQ.filter((q) => K.vivas.has(q)), portas = O.map((q) => { const p = K.vivas.get(q).porta; return p && K.pronta(q) && (VAGAS[q.t] && q.t !== 'torre' || q.t === 'forno') ? { x: p.x, z: p.z, yaw: q.t === 'forno' ? rumo(p, q) + Math.PI : q.a } : null; }).filter(Boolean);
    for (const c of C.cantos) povo.enfeitar(C, c); povo.abrir(C, O.filter((q) => TIPOS[q.t] && K.pronta(q)), portas); povo.montes(C, V.a.povo.pilha); V.marca = this.marca(V.a); V.pilha = V.a.povo.pilha.join();
  }
  marca(a) { return JSON.stringify(a.povo.cantos.map((c) => [c.tipo, c.x, c.z])) + a.obrasQ.map((q) => `${q.t}${q.x}${q.e}${this.K.vivas.has(q) ? 1 : 0}`).join(); }
  async trazer(V, q) {
    const { G } = this, { c } = V; V.vindo.add(q.k); try {
      const usa = (i) => c.npcs.filter((n) => n.id === i).length, L = q.o === 'guarda' ? TROPA : GENTE, id = usa(q.i) < 2 ? q.i : L.find((i) => (POR_ID.get(i).sexo === 'f' ? 'f' : 'm') === q.s && c.sis.corpoDe(i) && !usa(i)); if (!id) { V.sem.add(q.k); return; } if (q.o === 'guarda') (c.guardas ||= new Set()).add(id); await c.lote(id, 2); if (this.V !== V || G.vila !== c || V.gente.has(q.k)) return;
      const e = V.onde.get(q.k); if (!e) return; const n = c.novo(id, e.x, e.z, { chave: `eco:${V.a.peer}:${q.k}`, nome: q.n, nomeTodo: `${q.n}, ${OFICIOS[q.o][q.s]} de ${V.a.povo.nome}`, sx: q.s, mem: [12, 0, 0], fase: 'eco', passo: 'caminhada', ritmo: 1.3, esc: 1, alvoV: G.pl.pos.clone(), prazo: 0, sauda: -99, modo: 'vila', oficio: 'obra_' + q.o, campo: { x: e.x, z: e.z }, eco: { q, V, vez: e.vez } }); n.v = 0; n.yaw = e.yaw; V.gente.set(q.k, n);
    } catch (e) { V.sem.add(q.k); console.warn('Moradores do amigo:', e); } finally { V.vindo.delete(q.k); }
  }
  largar() { const V = this.V; if (!V) return; this.V = null; if (V.C) this.povo.recolherCena(V.C); for (const n of V.gente.values()) this.povo.apagar(V.c, n); }
  atualizar(dt) {
    const { G } = this; if ((this.t += dt) < 0.3) return; this.t = 0; const c = G.vila, pode = c?.r && c.npcs.length && (c.pronta || c.r.id === 'hrafnvik') && !G.alem && !G.casas?.ativo, a = pode ? this.perto() : null; let V = this.V; if (V && (V.a !== a || V.c !== c)) { this.largar(); V = null; } if (!a) return;
    if (!V) { V = this.V = { a, c, C: null, gente: new Map(), onde: new Map(), vindo: new Set(), sem: new Set() }; this.povo.falas(c); } const P = this.ler(a);
    if (!V.C || V.marca !== this.marca(a)) { if (V.C) this.povo.recolherCena(V.C); this.cenario(V); } else if (V.pilha !== P.pilha.join()) { V.pilha = P.pilha.join(); this.povo.montes(V.C, P.pilha); }
    if (V.u !== a.povoU) { V.u = a.povoU; const vai = new Map(); for (const q of lista(a.povoU).slice(0, LIMITE)) { if (!Array.isArray(q) || !q.slice(0, 8).every(Number.isFinite)) continue; vai.set(q[0], { x: num(q[1], -4000, 4000), z: num(q[2], -4000, 4000), yaw: num(q[3], -7, 7), clip: ACOES_VILA[q[4]] || 'parado', mao: MAO[q[5]] || null, dorme: !!q[6], vez: q[7] }); } V.onde = vai; }
    const max = this.touch ? 6 : LIMITE, quer = P.gente.filter((q) => V.onde.has(q.k) && !V.sem.has(q.k)).slice(0, max); for (const [k, n] of V.gente) { const q = quer.find((x) => x.k === k); if (!q) { this.povo.apagar(c, n); V.gente.delete(k); continue; } n.eco.q = q; n.oficio = 'obra_' + q.o; n.armado = q.o === 'guarda'; n.nomeTodo = `${q.n}, ${OFICIOS[q.o][q.s]} de ${P.nome}`; n.recolhido = n.oculto = V.onde.get(k).dorme; }
    if (!V.vindo.size) { const q = quer.find((x) => !V.gente.has(x.k)); if (q) this.trazer(V, q); }
  }
  // ---------- cada quadro: segue o recado ----------
  mover(c, n, dt) {
    const E = n.eco, e = E.V.onde.get(E.q.k); if (!e) return; const pl = this.G.pl, dp = dist(n, pl.pos), d = Math.hypot(e.x - n.x, e.z - n.z), papo = c.papo?.n === n; if (d > 9 || n.oculto) { n.x = e.x; n.z = e.z; n.yaw = e.yaw; n.v = 0; }
    else { const alvo = d > 0.12 ? Math.min(5, d / 0.55) : 0; n.v += (alvo - n.v) * (1 - Math.exp(-dt * 6)); const s = Math.min(d, n.v * dt); if (d > 1e-3) { n.x += (e.x - n.x) / d * s; n.z += (e.z - n.z) / d * s; } const anda = n.v > 0.35 && d > 0.2, y = anda ? rumo(n, e) : papo && !/^sent/.test(e.clip) ? rumo(n, pl.pos) : e.yaw; n.yaw += ang(y - n.yaw) * (1 - Math.exp(-dt * 7)); }
    n.y = c.altura(n.x, n.z); const uma = UMA.has(e.clip); E.mao = n.v > 0.35 && e.mao?.prop !== 'caixa' ? null : e.mao; E.som = SOM[E.q.o]; if (n.g && c.t > n.g.ate) n.g = null; if (n.falaAte < c.t) n.falaGesto = 0;
    if (uma && e.clip !== 'morte' && e.clip !== 'levanta') { if (E.vez !== e.vez) { E.vez = e.vez; c.gesto(n, e.clip); } } if (n.g) { if (n.clip !== n.g.clip || n.repete) { n.repete = false; n.clip = n.g.clip; n.ini = c.t; n.vel = n.g.vel; n.troca = true; } return; }
    let k = uma && e.clip !== 'morte' && e.clip !== 'levanta' ? E.q.o === 'guarda' && e.clip === 'ataque1' ? 'defesa' : 'parado' : e.clip, vel = 1; if (e.clip !== 'morte') { if (n.v > 2.6) { k = 'corrida'; vel = n.v / 4.6; } else if (n.v > 0.35) { k = e.mao?.prop === 'caixa' ? 'carrega' : 'caminhada'; vel = n.v / 1.5; } else if (/^(caminhada\d?|corrida|carrega)$/.test(k)) k = 'parado'; } c.som(n, k, dp); c.clip(n, k, vel);
  }
  agir(c, n) { // conversa curta: quem manda nele é o dono
    const { V, q } = n.eco, d = c.euDigo(c.F.EU.ola, n, 'acena'); n.sauda = c.t; n.notaAte = c.t + d + 4; c.papo = { n, etapa: 0, ini: c.t, ocupado: c.t + 99, gente: [n] }; c.depois(d * 0.75, () => { if (c.papo?.n !== n) return; const f = sort(q.o === 'guarda' ? FALA.guarda : FALA.lida).replaceAll('{v}', V.a.povo?.nome || 'casa').replaceAll('{d}', V.a.nome), t = c.dizer(n, f, { prio: 4, humor: 0.6 }); if (n.v < 0.3 && !/^sent/.test(n.clip) && !n.eco.mao) c.gesto(n, 'acena'); c.depois(t, () => { if (c.papo?.n === n) c.fecharPapo(); }); });
  }
}
