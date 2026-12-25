// Corpos e covas iguais para todos: o servidor da sala guarda a lista de cada mundo e avisa quem está jogando.
// Tudo o que chega vem de outra máquina: números passam por limites, textos são limpos e só entram na tela com textContent. Sem servidor, cada um segue com os seus.
import { POR_ID } from '../chars/catalogo.js';
const num = (v, a, b, p = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : p), txt = (s, n) => (typeof s === 'string' ? s.replace(/[\p{C}]/gu, '').trim().slice(0, n) : ''), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), r2 = (v) => Math.round(v * 100) / 100, CHAVE = /^c[0-9a-f]{12}$/;
export const novaChave = () => 'c' + [...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(16).padStart(2, '0')).join('');
export const etiqueta = () => 'h' + [...crypto.getRandomValues(new Uint8Array(4))].map((b) => b.toString(16).padStart(2, '0')).join(''); // com etiqueta, a luta aparece para quem está perto
export const sorte = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return h >>> 0; }; // o mesmo texto dá o mesmo número em qualquer máquina
export const dado = (s) => { let a = sorte(s); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const seg = () => performance.now() / 1000;
export class Rede {
  constructor(M, some) { Object.assign(this, { M, some, on: false, srv: new Map(), fila: new Map(), novas: [] }); }
  ligar(sala) { if (!sala.onMortos) return; this.sala = sala; sala.onMortos((d) => { if (d.cai) { this.on = false; this.novas = []; this.fila.clear(); } else this.novas.push(d); }); }
  publicar(x, espera = 1) { if (this.on) this.fila.set(x.k, espera); }
  cortejo(K) { if (this.on) this.mandar({ cj: [K.c.k, r2(K.x), r2(K.z)] }); }
  mandar(m) { this.sala.mortos(m); }
  idade(r) { return r.i + seg() - r.rt; }
  refazer() { if (this.on) this.novas.unshift({ mt: [...this.srv.values()].map((r) => ({ ...r, i: this.idade(r) })), todos: true, meu: true }); } // saga trocada: o mundo continua o mesmo
  responsavel(c) { // uma pessoa só conduz a família: a que está mais perto do corpo
    const J = this.M.G.juntos; if (!this.on || !J) return true; const eu = dist(this.M.G.pl.pos, c); for (const a of J.amigos.values()) if (a.aqui && !a.pausa && a.p) { const d = dist(a.p, c); if (d < eu - 0.5 || (Math.abs(d - eu) <= 0.5 && a.peer < J.eu)) return false; } return true;
  }
  ficha(x, cova) {
    const o = { k: x.k, nome: txt(x.nome, 24) || 'Viking', sx: x.sx === 'f' ? 'f' : 'm', r: x.r, x: r2(x.x), z: r2(x.z), yaw: r2((x.yaw || 0) % 6.2832), pa: x.pa | 0, i: Math.max(0, Math.round(this.vida(x))) }; if (x.meu || x.an) o.an = 1;
    if (cova) return { ...o, t: 1, ...(x.longe ? { l: 1 } : {}), ...(x.quem === 'eu' ? { q: txt(this.M.G.lendas?.nome, 18) } : x.q ? { q: x.q } : {}) };
    o.id = o.an ? 'eu-' + x.k : x.id; if (x.acha) o.f = Math.max(1, Math.round(x.acha - x.em)); if (x.bando) o.b = 1; if (x.sumiu) o.u = 1; if (o.an) { const a = x.ap || this.M.aparencia(x); if (!a) return null; o.ap = a; } return o;
  }
  vida(x) { const j = this.M.agora - x.em; return x.dz ? Math.max(j, (Date.now() - x.dz) / 1000) : j; } // o que já foi de todos envelhece mesmo com o jogo fechado
  limpar(r) {
    if (!r || typeof r !== 'object' || !CHAVE.test(r.k) || !this.M.G.reinos.some((q) => q.id === r.r)) return null; const o = { k: r.k, nome: txt(r.nome, 24) || 'Viking', sx: r.sx === 'f' ? 'f' : 'm', r: r.r, x: num(r.x, -4000, 4000), z: num(r.z, -4000, 4000), yaw: num(r.yaw, -7, 7), pa: num(r.pa, 0, 2) | 0, i: num(r.i, 0, 1e9), rt: seg() }; if (r.an) o.an = 1;
    if (r.t) { o.t = 1; if (r.l) o.l = 1; const q = txt(r.q, 18); if (q) o.q = q; return o; }
    if (o.an) { const lim = (v, re) => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([k, x]) => /^[a-z_]{2,14}$/.test(k) && typeof x === 'string' && re.test(x)).slice(0, 20)); o.ap = { pecas: lim(r.ap?.pecas, /^[\w-]{1,40}$/), cores: lim(r.ap?.cores, /^#[0-9a-f]{3,8}$/i) }; o.id = 'eu-' + r.k; } else { if (!POR_ID.has(r.id)) return null; o.id = r.id; }
    o.f = num(r.f, 0, 9000); if (r.b) o.b = 1; if (r.u) o.u = 1; return o;
  }
  receber(r) {
    const { M } = this, s = M.s, t = s.t.find((x) => x.k === r.k), c = s.l.find((x) => x.k === r.k); this.srv.set(r.k, r);
    if (r.t) {
      if (t) { if (Math.hypot(t.x - r.x, t.z - r.z) > 0.1) { if (t.quem === 'eu') { t.quem = 'outro'; t.contado = 1; } Object.assign(t, { x: r.x, z: r.z, yaw: r.yaw, longe: r.l, q: r.q }); if (M.cova?.t !== t) M.tirarCova(t); } return; } // alguém enterrou um instante antes
      const n = { k: r.k, nome: r.nome, sx: r.sx, pa: r.pa, r: r.r, x: r.x, z: r.z, yaw: r.yaw, longe: r.l, fam: c?.fam, quem: r.q ? 'outro' : 'familia', q: r.q, em: M.agora - r.i, an: r.an, meu: c?.meu }; s.t.push(n); M.podar(); if (c) M.cobrir(c, n); return;
    }
    if (t) { this.srv.delete(r.k); return this.publicar(t, 0); } if (r.i > this.some) return; const em = M.agora - r.i, dz = Date.now() - r.i * 1000; if (c) { c.em = em; c.dz = dz; return; }
    s.l.push({ k: r.k, id: r.id, nome: r.nome, sx: r.sx, r: r.r, x: r.x, z: r.z, yaw: r.yaw, pa: r.pa, em, dz, acha: r.f ? em + r.f : 0, bando: r.b, sumiu: r.u, an: r.an, ap: r.ap }); M.podar();
  }
  quadro(dt) {
    const { M } = this, s = M.s; if (!this.sala && M.G.juntos?.sala) this.ligar(M.G.juntos.sala); while (this.novas.length) { const d = this.novas.shift();
      if (d.todos) { this.on = true; this.srv.clear(); this.fila.clear(); for (const x of [...s.l, ...s.t]) if (!CHAVE.test(x.k)) { const v = novaChave(); for (const m of [M.corpos, M.tumbas]) if (m.has(x.k)) { const q = m.get(x.k); m.delete(x.k); m.set(v, q); } x.k = v; } }
      for (const q of Array.isArray(d.mt) ? d.mt.slice(0, 200) : []) { const r = this.limpar(q); if (r) this.receber(r); }
      if (d.todos) { for (const c of [...s.l]) if (!this.srv.has(c.k)) { if (this.vida(c) > this.some) M.tirar(c); else this.publicar(c, 0); } for (const t of s.t) if (!this.srv.get(t.k)?.t) this.publicar(t, 0); }
      for (const k of Array.isArray(d.mf) ? d.mf : []) { this.srv.delete(k); const c = s.l.find((x) => x.k === k), t = s.t.find((x) => x.k === k); if (c && M.cova?.c !== c) M.tirar(c); if (t && M.cova?.t !== t) { M.tirarCova(t); s.t = s.t.filter((x) => x !== t); } }
      if (Array.isArray(d.cj)) M.seguir(d.cj[0], num(d.cj[1], -4000, 4000), num(d.cj[2], -4000, 4000), d.de); }
    if (!this.on || !this.fila.size) return; let L = [], n = 0; const sai = () => { if (L.length) this.mandar({ mt: L }); L = []; n = 0; };
    for (const [k, e] of this.fila) { if (e - dt > 0) { this.fila.set(k, e - dt); continue; } this.fila.delete(k); const t = s.t.find((x) => x.k === k), x = t || s.l.find((y) => y.k === k); if (!x) continue; const f = this.ficha(x, !!t); if (!f) continue; if (!t) x.dz = Date.now() - f.i * 1000; const j = JSON.stringify(f).length * 1.3; if (n + j > 5500 || L.length >= 20) sai(); L.push(f); n += j; this.srv.set(k, { ...f, rt: seg() }); } sai();
  }
  acertar(s) { if (this.on) for (const c of s.l) { const r = this.srv.get(c.k); if (r && !r.t) c.em = this.M.agora - this.idade(r); } } // relógio de todos, não o de cada saga
}
