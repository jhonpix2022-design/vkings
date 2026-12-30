// Ligação com o servidor do próprio site (site/servidor.mjs): contas com nome e senha, e a sala de quem está jogando. As contas podem ficar em outro endereço (meta vkings:contas, no Supabase).
// Só entra em ação quando o jogo NÃO está no link do Claude.
const ler = (n) => document.querySelector(`meta[name="vkings:${n}"]`)?.content.trim().replace(/\/?$/, '/'), fixa = ler('servidor'), sala = fixa && fixa !== '/' ? fixa : '', contas = ler('contas'), BASE = new URL(sala || './', location.href), API = contas && contas !== '/' ? new URL(contas, location.href) : new URL('api/', BASE), CH = 'hrafnvik.site', web = /^https?:$/.test(location.protocol) && !window.claude?.use;
export const possivel = web; // vale a pena procurar um servidor?
let ficha = null; try { ficha = localStorage.getItem(CH) || null; } catch { /* sem disco */ }
async function pedir(rota, metodo = 'GET', corpo) {
  let r, t; try { r = await fetch(new URL(rota, API), { method: metodo, headers: { ...(corpo ? { 'content-type': 'application/json' } : {}), ...(ficha ? { authorization: 'Bearer ' + ficha } : {}) }, body: corpo && JSON.stringify(corpo), credentials: 'omit', signal: AbortSignal.timeout?.(20000) }); t = await r.text(); } catch { throw { code: 'unavailable' }; }
  let v = null; try { v = JSON.parse(t); } catch { /* não é do nosso servidor */ } if (r.ok && v) return v; throw { code: r.status === 401 ? 'entre' : r.status === 413 ? 'quota_exceeded' : r.status === 429 ? 'resource_exhausted' : r.status >= 500 ? 'unavailable' : 'invalid_argument', erro: v?.erro };
}
const guardar = (f, fica) => { ficha = f; try { if (f && fica) localStorage.setItem(CH, f); else localStorage.removeItem(CH); } catch { /* sem disco */ } };
class Site {
  constructor(uid) { this.uid = uid; this.seguro = window.isSecureContext; if (!uid) guardar(null); }
  async abrir(rota, nome, senha, fica) { const v = await pedir(rota, 'POST', { nome, senha }); guardar(v.ficha, fica); return this.uid = v.uid; } // rota: criar ou entrar
  async sair() { const f = ficha; if (f) await pedir('sair', 'POST', {}).catch(() => 0); guardar(null); this.uid = null; }
  async apagar() { await pedir('apagar', 'POST', {}); guardar(null); this.uid = null; }
  get col() { const um = (v) => ({ exists: !!v, data: () => v }), todos = async () => (await pedir('sagas')).docs; return { get: async () => ({ docs: Object.entries(await todos()).map(([id, v]) => ({ id, ...um(v) })) }), doc: (id) => ({ get: async () => um((await todos())[id]), set: (v) => pedir('sagas/' + id, 'PUT', v) }) }; }
  sala() { return aSala(); }
}
class Sala { // mesmo jeito da sala do Claude: presence, onPeers, onConnection
  constructor() { this.g = new Map(); this.meu = {}; this.fp = this.fc = () => 0; this.fila = []; this.fm = (d) => { if (d.todos || d.cai) this.fila = []; if (!d.cai) this.fila.push(d); }; this.vez = 0; this.mundo = ''; this.acordar(); this.ligar(); setInterval(() => { if (this.on && Date.now() - this.ouvi > 25000) this.ws.close(); }, 5000); addEventListener('online', () => { if (!this.on) { clearTimeout(this.tm); this.ligar(); } }); }
  acordar() { if (sala) fetch(new URL('api/estado', BASE), { mode: 'no-cors', credentials: 'omit' }).catch(() => 0); } // hospedagem grátis dorme: uma visita comum acorda
  ligar() {
    if (this.ws && this.ws.readyState < 2) return; const u = new URL('sala', BASE); u.protocol = u.protocol.replace('http', 'ws'); const m = this.mundo || new URLSearchParams(location.search).get('mundo'); if (m) u.searchParams.set('mundo', m); const ws = this.ws = new WebSocket(u); const prazo = setTimeout(() => { if (!this.on || this.ws !== ws) ws.close(); }, 45000);
    ws.onmessage = (e) => { let d; try { d = JSON.parse(e.data); } catch { return; } this.ouvi = Date.now(); if (d.eu) { clearTimeout(prazo); this.eu = d.eu; this.mundo = d.mundo; this.g = new Map(d.g); this.meu = {}; this.on = true; this.vez = 0; this.fc(true); this.avisar(); if (Array.isArray(d.mt)) this.fm({ mt: d.mt, todos: true }); return; } if (d.mt || d.mf || d.cj) this.fm(d); if (d.m) for (const [id, p] of d.m) { const s = { ...this.g.get(id) }; for (const k in p) if (p[k] === null) delete s[k]; else s[k] = p[k]; this.g.set(id, s); } if (d.s) for (const id of d.s) this.g.delete(id); if (d.m || d.s) this.avisar(); };
    ws.onclose = () => { clearTimeout(prazo); if (this.ws !== ws) return; if (this.on) { this.on = false; this.g.clear(); this.fm({ cai: 1 }); this.fc(false); this.avisar(); } this.vez++; this.tm = setTimeout(() => this.ligar(), Math.min(this.eu ? 20000 : 6000, 800 * 1.7 ** this.vez) * (0.7 + Math.random() * 0.6)); };
  }
  avisar() { this.fp({ peers: [{ peer: this.eu, isMe: true, sameTab: true, kind: 'viewer', presence: {} }, ...[...this.g].map(([peer, presence]) => ({ peer, isMe: false, sameTab: false, kind: 'viewer', presence }))] }); }
  onPeers(f) { this.fp = f; if (this.on) this.avisar(); } onConnection(f) { this.fc = f; if (this.on) f(true); }
  onMortos(f) { this.fm = f; this.fila.splice(0).forEach(f); } mortos(m) { if (this.on && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); } // corpos e covas do mundo
  async presence(p) { if (!this.on || this.ws.readyState !== 1) throw { code: 'unavailable' }; this.ws.send(JSON.stringify(p)); }
}
let _sala; const aSala = () => (_sala ||= new Sala());
export const salaPropria = () => (web && sala ? aSala() : null); // endereço da sala escrito na página: tenta até conseguir
let achado; export const site = () => (achado ||= !web ? Promise.resolve(null) : (async () => { for (let i = 0; i < 4; i++) { try { const v = await pedir('estado'); return v.vkings === 1 ? new Site(v.uid) : null; } catch (e) { if (e.code !== 'unavailable') return null; await new Promise((r) => setTimeout(r, 1500 * (i + 1))); } } achado = null; return undefined; })()); // undefined: fora do ar agora (dá para tentar mais tarde); null: aqui não há servidor
