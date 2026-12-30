// Serviços dos moradores: um por vez, tirado do que a pessoa está mesmo fazendo. O jeito de entregar volta para cobrar ou agradecer mais tarde.
// Tudo fica em M.bolsa.afazer (o serviço) e M.bolsa.voltas (o que ainda vai acontecer). As falas estão em vila/falas-recados.js.
import { heightAt } from '../world.js'; import { ferramenta } from '../cenario/oficios.js';
import { PEIXE } from './oceano.js'; import { SERVICOS, PLANO, DESISTE, VENCEU } from '../vila/falas-recados.js';
const R = Math.random, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rumo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), chave = (n) => n.chave || n.id, BASE = ['caido', 'foge', 'escapa', 'fora', 'lei'];
export class Afazeres {
  constructor(G, M, H) { Object.assign(this, { G, M, H, obj: [], alvo: null }); }
  get a() { return this.M.bolsa.afazer || null; }
  get D() { return SERVICOS[this.a?.k]; }
  get aqui() { const a = this.a; return a && a.r === this.M.casa && !this.M.noMar() && !this.G.alem && !this.H.quieto ? a : null; }
  tx(s, a = this.a) { return s.replaceAll('{de}', a.nome).replaceAll('{b}', a.nb || ''); }
  recomecar() { this.limpar(); this.alvo = null; }
  limpar() { for (const o of this.obj) this.G.scene.remove(o); this.obj = []; this.posto = null; }
  achar(k) { const v = this.G.vila; return v?.r?.id === this.M.casa ? v.npcs.find((n) => chave(n) === k) : null; }
  pronto(a = this.a) { return a.k === 'pesca' ? this.M.nPeixes >= 3 : a.k === 'visita' ? !!a.disse : a.pts.length && a.pts.every((p) => p.ok); }
  longe(q) { return Math.round(dist(q, this.G.pl.pos)); }
  onde() { const a = this.aqui; if (!a) return null; if (this.pronto()) return this.alvo; if (a.k === 'visita') return this.alvo; return a.pts?.filter((p) => !p.ok).sort((p, q) => this.longe(p) - this.longe(q))[0] || null; }
  destino() { return this.onde() || (this.aqui?.k === 'pesca' ? this.H.achar('neg:peixaria', true) : null); } // sem peixe, a bússola mostra a peixaria
  meta() { const a = this.aqui, D = this.D; if (!a || !D) return null; const q = this.onde(), m = q ? `, a ${this.longe(q)} m` : ''; if (this.pronto()) return [D.t, `Volte a falar com ${a.nome}${m}`]; if (a.k === 'pesca') return [D.t, `${D.d}: ${this.M.nPeixes} de 3`]; if (a.k === 'visita') return [D.t, this.tx(D.d) + m]; return [D.t, `${D.d}: ${a.pts.filter((p) => p.ok).length} de ${a.pts.length}${m}`]; }
  noMapa(ponto) { const q = this.onde(); if (q) ponto(q.x, q.z, '#3f7d4e', this.D.t, 6); }

  // ---------- pegar o serviço ----------
  pontos(v, k) { // os lugares do serviço, os mesmos que os moradores usam
    const q = this.G.rotina, L = [], P = v.mato?.ok ? v.mato.P : null, por = (l, n, sep) => { for (const p of l) if (L.length < n && !L.some((o) => dist(o, p) < sep) && !q.perigoso(v, p)) L.push({ x: +p.x.toFixed(2), z: +p.z.toFixed(2), yaw: p.yaw || 0 }); };
    if (k === 'ervas' && P) por([...P.ervas].sort((a, b) => dist(a, v.centro) - dist(b, v.centro)).slice(0, 9).sort(() => R() - 0.5), 3, 9); if (k === 'tronco' && P) por([...P.tronco].sort(() => R() - 0.5), 1, 1); if (k === 'cerca') for (let i = 0; i < 14 && L.length < 3; i++) por(q.cerca(v), 3, 8); return L;
  }
  montar(n, v, k) { // devolve o serviço, ou nada se hoje não dá
    const a = { k, r: v.r.id, de: chave(n), nome: n.nome, ini: this.G.save.time, pts: [] }; if (['ervas', 'tronco', 'cerca'].includes(k)) { a.pts = this.pontos(v, k); if (a.pts.length < (k === 'tronco' ? 1 : 3)) return null; }
    if (k === 'visita') { const l = v.npcs.filter((o) => o !== n && !o.rei && !o.guarda && !o.conselheiro && !o.neg && !o.cacador && !o.passa && !o.rua && !o.sua && !o.oculto && o.id !== 'npcs-30' && o.trab !== 'banca'), b = l[(R() * l.length) | 0]; if (!b) return null; a.b = chave(b); a.nb = b.nome; } return a;
  }
  opcoes(n, v) {
    const a = this.aqui, L = [], { M } = this; if (!v.r || n.passa || n.sua) return L;
    if (a) { const D = this.D; if (chave(n) === a.de) { if (this.pronto()) L.push({ t: 'Falar do serviço', f: () => this.entregar(n, v) }); L.push({ t: DESISTE[0], f: () => { n.escolhas = null; this.fim(); this.G.lacos.dialogo(v, n, DESISTE[1], DESISTE[2], { fim: () => { v.marcar(n, -4); v.fecharPapo(); } }); } }); } else if (D.outro && this.pronto() && this.H.achar(D.outro.quem, true) === n) L.push({ t: D.outro.t, f: () => { n.escolhas = null; this.outro(n, v); } }); return L; }
    const k = PLANO[n.plano?.nome]; if (!M.bolsa.afazer && k && n.perguntou === n.plano && this.G.save.time > (M.bolsa.afazerT || 0) && !(n.plano.ajuda > this.G.save.time) && !(M.bolsa.voltas || []).some((x) => x.de === chave(n))) L.push({ t: 'Oferecer ajuda', f: () => this.pegar(n, v, k) }); return L;
  }
  pegar(n, v, k) {
    const D = SERVICOS[k], a = this.montar(n, v, k), { G, M } = this; n.escolhas = null; const pl = n.plano; pl.ajuda = a ? G.save.time + 25 : Infinity; /* se a conversa for cortada, dá para oferecer de novo */ if (!a) return G.lacos.dialogo(v, n, D.eu, 'Hoje não. Tem coisa rondando lá fora. Amanhã, com sol.', { fim: () => v.marcar(n, 2) });
    G.lacos.dialogo(v, n, D.eu, this.tx(D.pede[0], a), { fim: () => { if (v.papo?.n !== n) return; const d = v.dizer(n, this.tx(D.pede[1], a), { prio: 5, gesto: 1, humor: 0.3 }); v.papo.ocupado = v.t + d; v.depois(d * 0.85, () => { if (this.M.bolsa.afazer) return; M.bolsa.afazer = a; pl.ajuda = Infinity; G.audio.horn(); G.hud.toast(D.t, this.tx(D.d, a), 5); v.papo?.n === n && v.fecharPapo(); M.keep(); }); } });
  }
  fim() { this.M.bolsa.afazer = null; this.M.bolsa.afazerT = this.G.save.time + 45; this.alvo = null; this.limpar(); this.M.keep(); }

  // ---------- fazer ----------
  asks() {
    const a = this.aqui, { G } = this, v = G.vila, p = G.pl.pos; if (!a || !v || v.papo) return null; if (!this.pronto() && a.pts.length) { const q = this.onde(), d = q ? dist(q, p) : 9; return d < 2.5 ? { t: this.D.usa, d, f: () => this.fazer(q) } : null; } if (v.crime.n || v.alarme > v.t) return null; // estaca, cesto e tronco não dependem de ninguém: guarda e alarme não travam
    const n = this.alvo; return n && !n.oculto && (this.pronto() || a.k === 'visita') && dist(n, p) < 2.7 ? { t: `Falar com ${n.nome}`, d: dist(n, p), f: () => (this.pronto() ? this.entregar(n, v) : this.visitar(n, v)) } : null;
  }
  fazer(q) { const a = this.a, D = this.D, { G } = this, i = a.pts.filter((p) => p.ok).length; q.ok = 1; const o = this.obj[a.pts.indexOf(q)]; if (o) o.visible = false; if (D.som) { G.audio.madeira(0.5); G.shake?.(0.12); } else G.audio.noise(900, 300, 0.12, 0.25, 'lowpass'); G.fx.dust(q.x, heightAt(q.x, q.z), q.z, 6); const fim = this.pronto(); G.hud.nota(D.achou[Math.min(i, D.achou.length - 1)], true); if (fim) setTimeout(() => this.a === a && G.hud.toast(D.t, this.tx(D.pronto), 6), 2600); this.M.keep(); }
  visitar(b, v) { const a = this.a, A = this.D.alvo; this.H.contar(v, b, [this.tx(A.fala)], A.op.map((o) => ({ t: o.t, f: () => this.fechar(b, v, o, () => { a.disse = o.bom ? 'bom' : 'mau'; this.alvo = null; this.G.hud.toast(this.D.t, this.tx(this.D.pronto), 4); }) }))); }
  entregar(n, v) { const a = this.a; let E = this.D.entrega; if (a.k === 'visita') E = E[a.disse]; this.H.contar(v, n, [this.tx(E.fala)], E.op.map((o) => ({ t: o.t, f: () => this.fechar(n, v, o, () => { this.voltar(a, o.volta); this.fim(); }) }))); }
  outro(n, v) { const a = this.a, o = this.D.outro; this.fechar(n, v, o, () => { const m = this.achar(a.de); if (m) v.marcar(m, o.rel); this.voltar(a, o.volta); this.fim(); }); }
  fechar(n, v, o, f, a = this.a) { // uma escolha: paga, responde, muda o mundo
    const { G, M, H } = this, b = M.bolsa; if (o.custa && b.ouro < o.custa) return G.hud.nota(`Faltam ${o.custa - b.ouro} de ouro para isso`, false); if (o.leva && M.nPeixes < o.leva) return G.hud.nota('Faltam peixes', false); n.escolhas = null; const s = this.a;
    G.lacos.dialogo(v, n, this.tx(o.eu, a), this.tx(o.resp, a), { humor: (o.ef?.rel || 0) < 0 ? -0.6 : 0.7, fim: () => { if (this.a !== s) return; if (o.custa) { b.ouro -= o.custa; G.audio.moeda(); } if (o.leva) { let q = o.leva; for (const k in b.peixes) { const x = Math.min(q, b.peixes[k]); b.peixes[k] -= x; q -= x; } } this.efeito(o, n, v, a); f?.(); M.keep(); v.depois(1.3, () => v.papo?.n === n && v.fecharPapo()); } });
  }
  efeito(o, n, v, a) { const e = o.ef || {}, { fama, ...x } = e; this.H.efeito({ ...x, ...(fama ? { fama: { [a.r]: fama } } : {}) }, n, v); if (o.eco) this.H.eco(o.eco.map((s) => this.tx(s, a))); if (o.cura) { const { pl, fx, audio } = this.G; pl.hp = pl.maxHp; fx.heal(pl.pos.x, pl.pos.y, pl.pos.z); audio.drink(); } if (o.peixe) { const p = this.M.bolsa.peixes, k = Object.keys(PEIXE)[0]; p[k] = (p[k] || 0) + o.peixe; this.G.hud.nota(`Você ganhou ${o.peixe} peixes`, true); } }

  // ---------- mais tarde ----------
  voltar(a, como) { const b = this.M.bolsa; if (como) b.voltas = [...(b.voltas || []), { k: a.k, r: a.r, de: a.de, nome: a.nome, nb: a.nb, como, em: this.G.save.time + 170 + R() * 160 }].slice(-6); }
  cobrar(v) { // quem você ajudou, ou enganou, vem falar com você
    const b = this.M.bolsa, t = this.G.save.time, x = b.voltas.find((q) => q.r === v.r.id && t > q.em && t > (q.nao || 0)); if (!x) return; const n = this.achar(x.de), V = SERVICOS[x.k]?.volta[x.como]; if (!n || !V) { b.voltas = b.voltas.filter((q) => q !== x); return; }
    if (n.dentro?.k === 'dentro') { n.dentro.ate = 0; return; } if (n.oculto || BASE.includes(n.fase) || dist(n, this.G.pl.pos) > 45) { x.nao = t + 8; return; } x.nao = t + 60;
    v.abordar(n, () => { if (!b.voltas.includes(x)) return; const feito = () => { b.voltas = b.voltas.filter((q) => q !== x); this.M.keep(); }; if (V.op) return this.H.contar(v, n, [this.tx(V.fala, x)], V.op.map((o) => ({ t: o.t, f: () => this.fechar(n, v, o, feito, x) }))); v.abrirPapo(n); this.G.lacos.dialogo(v, n, null, this.tx(V.fala, x), { humor: 0.5, fim: () => { this.efeito(V, n, v, x); feito(); v.depois(1.2, () => v.papo?.n === n && v.fecharPapo()); } }); }, { corre: false, dura: 40 });
  }
  atualizar(v) {
    const b = this.M.bolsa, a = this.aqui, { G } = this; if (this.a && !this.D) b.afazer = null; if (this.a && G.save.time - this.a.ini > 1500) { G.hud.nota(this.tx(VENCEU), false); this.fim(); return; } if (!a) { if (this.obj.length) this.limpar(); this.alvo = null; } else if (v?.r) {
      const k = this.pronto() || a.k === 'pesca' ? a.de : a.k === 'visita' ? a.b : null, n = k && this.achar(k); if (n?.dentro?.k === 'dentro' && dist(n, G.pl.pos) < 26) n.dentro.ate = 0; this.alvo = n || null; if (k && !n) { G.hud.nota(this.tx(VENCEU), false); this.fim(); return; }
      if (a.pts.length && this.posto !== a) { this.limpar(); this.posto = a; const m = { ervas: 'cesto', tronco: 'tronco' }[a.k]; if (m) this.obj = a.pts.map((q) => { const o = ferramenta(G.cen, m); o.position.set(q.x, heightAt(q.x, q.z) + (m === 'tronco' ? 0.12 : 0), q.z); o.rotation.y = q.yaw; o.scale.setScalar(m === 'cesto' ? 1.5 : 1.2); o.visible = !q.ok; G.scene.add(o); return o; }); }
    }
    if (b.voltas?.length && v?.r && !this.M.noMar() && !v.abordando && !v.fes && !G.cerco.ativo && !this.H.briga && G.lacos.calmo(v)) this.cobrar(v);
  }
}
