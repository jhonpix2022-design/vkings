// Servidor do VKINGS para o seu site: entrega o jogo (pasta publico), liga quem está jogando (/sala) e guarda as contas (pasta dados).
// Ligar: node servidor.mjs       Porta: variável PORT (padrão 8080)      Trocar uma senha esquecida: node servidor.mjs senha "Nome da conta"
// Se o jogo ficar em outro endereço, diga qual: ORIGENS=https://meusite.com,https://www.meusite.com   (ORIGENS=* aceita qualquer um)
// SEM_CONTAS=1: só a sala, com as contas em outro lugar (Supabase).   ECONOMIA=1: comprime e manda menos vezes, para hospedagem com pouco tráfego.
import http from 'node:http'; import fs from 'node:fs'; import fsp from 'node:fs/promises'; import path from 'node:path'; import zlib from 'node:zlib'; import crypto from 'node:crypto'; import { promisify } from 'node:util'; import { fileURLToPath } from 'node:url'; import { WebSocketServer } from 'ws';
const AQUI = path.dirname(fileURLToPath(import.meta.url)), PUB = path.join(AQUI, 'publico'), DADOS = path.resolve(process.env.DADOS || path.join(AQUI, 'dados')), CONTAS = path.join(DADOS, 'contas'), PORTA = +process.env.PORT || 8080;
const ORIGENS = new Set((process.env.ORIGENS || '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean)), POR_MUNDO = +process.env.POR_MUNDO || 24, MAX = +process.env.MAX_JOGADORES || 300, POR_IP = 12, SEM_CONTAS = process.env.SEM_CONTAS === '1', ECONOMIA = process.env.ECONOMIA === '1';
const scrypt = promisify(crypto.scrypt), hex = (n) => crypto.randomBytes(n).toString('hex'), sha = (s) => crypto.createHash('sha256').update(s).digest('hex'), chave = (n) => n.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' '), DIAS = 60 * 864e5;

// ---------- contas: um arquivo por conta; a senha nunca é guardada, só a prova dela (scrypt com sal) ----------
fs.mkdirSync(CONTAS, { recursive: true, mode: 0o700 }); const porNome = new Map(), fichas = new Map(), filas = new Map();
for (const f of fs.readdirSync(CONTAS)) if (/^[0-9a-f]{24}\.json$/.test(f)) try { const c = JSON.parse(fs.readFileSync(path.join(CONTAS, f), 'utf8')); const { docs, ...x } = c; fichas.set(c.id, x); porNome.set(chave(c.nome), c.id); } catch (e) { console.error('Conta com defeito, pulei:', f, e.message); }
const arq = (id) => path.join(CONTAS, id + '.json'), ler = async (id) => JSON.parse(await fsp.readFile(arq(id), 'utf8'));
const emFila = (id, f) => { const p = (filas.get(id) || Promise.resolve()).then(f, f); filas.set(id, p); const fim = () => { if (filas.get(id) === p) filas.delete(id); }; p.then(fim, fim); return p; };
async function gravar(c) { const t = arq(c.id) + '.' + hex(4) + '.tmp', h = await fsp.open(t, 'w', 0o600); try { await h.writeFile(JSON.stringify(c)); await h.sync(); } finally { await h.close(); } await fsp.rename(t, arq(c.id)); const { docs, ...x } = c; fichas.set(c.id, x); } // troca inteira: queda de luz não deixa arquivo pela metade
let contando = 0; async function provar(senha, sal) { if (contando >= 12) throw { http: 503, erro: 'ocupado' }; contando++; try { return (await scrypt(senha.normalize('NFC'), Buffer.from(sal, 'hex'), 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 })).toString('hex'); } finally { contando--; } }
const igual = (a, b) => crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));

if (process.argv[2] === 'senha') { const id = porNome.get(chave(process.argv[3] || '')); if (!id) { console.log('Não achei essa conta.'); process.exit(1); } const c = await ler(id), nova = hex(5); c.sal = hex(16); c.prova = await provar(nova, c.sal); c.fichas = []; await gravar(c); console.log(`Senha nova de ${c.nome}: ${nova}\nReinicie o servidor para ela valer.`); process.exit(0); }

const conta = new Map(); // freios por endereço: [quantas, até quando]
const freio = (k, max, ms, soma = 1) => { const t = Date.now(); let v = conta.get(k); if (!v || v[1] < t) conta.set(k, v = [0, t + ms]); if (v[0] >= max) return true; v[0] += soma; return false; };
setInterval(() => { const t = Date.now(); for (const [k, v] of conta) if (v[1] < t) conta.delete(k); }, 60000).unref();
const interno = (a) => /^(::1$|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|f[cd])/.test(a), ip = (q) => { const a = (q.socket.remoteAddress || '').replace(/^::ffff:/, ''); if (!interno(a)) return a; if (process.env.RENDER && q.headers['cf-connecting-ip']) return String(q.headers['cf-connecting-ip']); /* no Render quem informa é o Cloudflare da frente */ const x = String(q.headers['x-forwarded-for'] || '').split(',').pop().trim(); return x || a; }; // atrás de nginx, Caddy ou da hospedagem, vale o endereço que eles informam
const origemOk = (q) => { const o = q.headers.origin; if (!o || ORIGENS.has('*') || ORIGENS.has(o)) return true; try { return new URL(o).host === (interno((q.socket.remoteAddress || '').replace(/^::ffff:/, '')) && q.headers['x-forwarded-host'] || q.headers.host); } catch { return false; } };
const corpo = (q, max) => new Promise((ok, nao) => { let n = 0; const L = []; q.on('data', (b) => { n += b.length; if (n > max) { nao({ http: 413, erro: 'grande' }); q.destroy(); } else L.push(b); }); q.on('end', () => { try { const v = JSON.parse(Buffer.concat(L).toString('utf8') || '{}'); if (!v || typeof v !== 'object' || Array.isArray(v)) throw 0; ok(v); } catch { nao({ http: 400, erro: 'pedido' }); } }); q.on('error', nao); });
const dono = (q) => { const m = /^Bearer ([0-9a-f]{24})\.([0-9a-f]{64})$/.exec(q.headers.authorization || ''), f = m && fichas.get(m[1]); return f && f.fichas.some((t) => t.ate > Date.now() && t.h === sha(m[2])) ? { id: m[1], h: sha(m[2]) } : null; };
const abrirSessao = (c) => { const s = hex(32); c.fichas = [...c.fichas.filter((t) => t.ate > Date.now()), { h: sha(s), ate: Date.now() + DIAS }].slice(-8); return `${c.id}.${s}`; };

async function api(q, r, rota) {
  const env = (v, s = 200) => { r.writeHead(s, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); r.end(JSON.stringify(v)); }, eu = dono(q), I = ip(q), nega = (http, erro) => { throw { http, erro }; };
  if (q.method === 'GET' && rota === 'estado') return env({ vkings: 1, uid: eu?.id || null, jogando: jogadores.size }); if (SEM_CONTAS) nega(404, 'nada');
  if (freio('api' + I, 240, 60000)) nega(429, 'calma');
  if (q.method === 'POST' && (rota === 'criar' || rota === 'entrar')) {
    const b = await corpo(q, 4096), nome = typeof b.nome === 'string' ? b.nome.normalize('NFKC').replace(/[\p{C}]/gu, '').trim().replace(/\s+/g, ' ') : '', senha = typeof b.senha === 'string' ? b.senha : ''; if (nome.length < 3 || nome.length > 24 || senha.length < 6 || senha.length > 100) nega(400, 'pedido'); const k = chave(nome);
    if (rota === 'criar') {
      if (porNome.has(k)) nega(409, 'existe'); if (freio('criar' + I, 8, 3600000)) nega(429, 'calma'); if (fichas.size >= 50000) nega(503, 'ocupado'); const id = hex(12); porNome.set(k, id);
      try { const c = { id, nome, criada: Date.now(), sal: hex(16), fichas: [], docs: {} }; c.prova = await provar(senha, c.sal); const ficha = abrirSessao(c); await gravar(c); return env({ uid: id, ficha }); } catch (e) { porNome.delete(k); throw e; }
    }
    const kf = 'err' + I + k; if ((conta.get(kf)?.[1] > Date.now() && conta.get(kf)[0] >= 10) || freio('ent' + I, 60, 900000)) nega(429, 'calma'); const id = porNome.get(k), f = id && fichas.get(id), p = await provar(senha, f?.sal || '00'.repeat(16)); if (!f || !igual(p, f.prova)) { freio(kf, 10, 900000); nega(401, 'senha'); } // mesma resposta e mesmo tempo para nome errado e senha errada
    return emFila(id, async () => { const c = await ler(id), ficha = abrirSessao(c); await gravar(c); env({ uid: id, ficha }); });
  }
  if (!eu) nega(401, 'entre'); const { id } = eu;
  if (q.method === 'POST' && rota === 'sair') return emFila(id, async () => { const c = await ler(id); c.fichas = c.fichas.filter((t) => t.h !== eu.h); await gravar(c); env({}); });
  if (q.method === 'POST' && rota === 'apagar') return emFila(id, async () => { const f = fichas.get(id); await fsp.unlink(arq(id)); fichas.delete(id); if (f) porNome.delete(chave(f.nome)); env({}); });
  if (q.method === 'GET' && rota === 'sagas') return env({ docs: (await emFila(id, () => ler(id))).docs });
  const m = /^sagas\/([\w-]{1,40})$/.exec(rota); if (q.method === 'PUT' && m) { const b = await corpo(q, 700000); if (JSON.stringify(b).length > 262144) nega(413, 'grande'); return emFila(id, async () => { const c = await ler(id), D = new Map(Object.entries(c.docs)); if (!D.has(m[1]) && D.size >= 4) nega(413, 'grande'); D.set(m[1], b); c.docs = Object.fromEntries(D); await gravar(c); env({}); }); }
  nega(404, 'nada');
}

// ---------- arquivos do jogo ----------
const TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.ktx2': 'image/ktx2', '.wasm': 'application/wasm', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.svg': 'image/svg+xml' }, APERTA = new Set(['.html', '.js', '.json', '.css', '.txt', '.svg', '.wasm']), zip = new Map(), TEM_JOGO = fs.existsSync(path.join(PUB, 'index.html'));
async function arquivo(q, r, url) {
  if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405); return r.end(); } if (!TEM_JOGO) { r.writeHead(url === '/' ? 200 : 404, { 'content-type': 'text/plain; charset=utf-8' }); return r.end(url === '/' ? `Servidor do VKINGS no ar. Jogando agora: ${jogadores.size}` : 'Não encontrado'); } let f; try { f = path.join(PUB, decodeURIComponent(url)); } catch { r.writeHead(400); return r.end(); } if (f.includes('\0') || (f !== PUB && !f.startsWith(PUB + path.sep)) || /[\\/]\./.test(f.slice(PUB.length))) { r.writeHead(404); return r.end('Não encontrado'); } if (f === PUB || f.endsWith(path.sep)) f = path.join(f, 'index.html');
  let s; try { s = await fsp.stat(f); } catch { /* segue */ } if (!s?.isFile()) { r.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); return r.end('Não encontrado'); } const ext = path.extname(f), gz = APERTA.has(ext) && /\bgzip\b/.test(q.headers['accept-encoding'] || ''), tag = `"${s.size.toString(36)}-${Math.round(s.mtimeMs).toString(36)}${gz ? 'z' : ''}"`, h = { 'content-type': TIPO[ext] || 'application/octet-stream', 'cache-control': 'no-cache', etag: tag, vary: 'accept-encoding' };
  if (String(q.headers['if-none-match'] || '').replace(/W\//g, '').split(/\s*,\s*/).includes(tag)) { r.writeHead(304, h); return r.end(); }
  if (gz) { let z = zip.get(f); if (z?.tag !== tag) { const p = fsp.readFile(f).then((b) => promisify(zlib.gzip)(b, { level: 7 })); zip.set(f, z = { tag, p }); p.catch(() => zip.delete(f)); } const b = await z.p; r.writeHead(200, { ...h, 'content-encoding': 'gzip', 'content-length': b.length }); return r.end(q.method === 'HEAD' ? undefined : b); }
  r.writeHead(200, { ...h, 'content-length': s.size }); if (q.method === 'HEAD') return r.end(); const e = fs.createReadStream(f); e.on('error', () => r.destroy()); r.on('close', () => e.destroy()); e.pipe(r);
}

// ---------- a sala: quem está jogando ----------
const CAMPOS = new Set(['v', 'n', 'e', 'p', 'a', 'h', 'r', 'g', 'b', 'l', 'c', 'q', 'k', 'w', 'z', 'o', 't', 'm', 's', 'y', 'j', 'u']), jogadores = new Map(), mundos = new Map(), PERTO = 220;
const lugar = (s) => (Array.isArray(s.p) && Number.isFinite(s.p[0]) && Number.isFinite(s.p[2]) ? s.p : null), junta = (a, b) => { for (const k in b) a[k] = b[k]; return a; };
// ---------- corpos e covas: a mesma lista para todos do mundo (fica na memória; se o servidor reinicia, quem está jogando conta de novo) ----------
const terras = new Map(), CORPOS = 40, COVAS = 60, APODRECE = 5400, numero = (v, a, b) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : 0), texto = (v, n) => (typeof v === 'string' ? v.replace(/[\p{C}]/gu, '').trim().slice(0, n) : '');
function morto(r) { // só passa o que o jogo conhece, no tamanho certo
  if (!r || typeof r !== 'object' || !/^c[0-9a-f]{12}$/.test(r.k) || !/^[a-z]{3,16}$/.test(r.r)) return null; const o = { k: r.k, nome: texto(r.nome, 24) || 'Viking', sx: r.sx === 'f' ? 'f' : 'm', r: r.r, x: numero(r.x, -4000, 4000), z: numero(r.z, -4000, 4000), yaw: numero(r.yaw, -7, 7), pa: numero(r.pa, 0, 2) | 0, em: Date.now() - numero(r.i, 0, 1e9) * 1000 }; if (r.an) o.an = 1;
  if (r.t) { o.t = 1; if (r.l) o.l = 1; const q = texto(r.q, 18); if (q) o.q = q; return o; } if (Date.now() - o.em > APODRECE * 1000) return null;
  if (o.an) { const lim = (v, re) => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([k, x]) => /^[a-z_]{2,14}$/.test(k) && typeof x === 'string' && re.test(x)).slice(0, 20)); o.id = 'eu-' + r.k; o.ap = { pecas: lim(r.ap?.pecas, /^[\w-]{1,40}$/), cores: lim(r.ap?.cores, /^#[0-9a-f]{3,8}$/i) }; } else { if (typeof r.id !== 'string' || !/^[a-z]{3,20}-\d{2,3}$/.test(r.id)) return null; o.id = r.id; }
  o.f = numero(r.f, 0, 9000); if (r.b) o.b = 1; if (r.u) o.u = 1; return o;
}
const conta1 = ({ em, ...r }) => ({ ...r, i: Math.round((Date.now() - em) / 1000) }), espalhar = (M, v, menos) => { const s = JSON.stringify(v); for (const o of M?.values() || []) if (o !== menos && o.ws.readyState === 1 && o.ws.bufferedAmount < 1 << 17) o.ws.send(s); };
function dosMortos(j, M, m) {
  const T = terras.get(j.mundo); if (!T) return; const t = Date.now(); j.cotaM = Math.min(130, (j.cotaM ?? 130) + (t - (j.tM || t)) * 0.0005); j.tM = t;
  if (Array.isArray(m.cj)) { if (--j.cotaM >= 0 && T.has(m.cj[0]) && !T.get(m.cj[0]).t) espalhar(M, { cj: [m.cj[0], numero(m.cj[1], -4000, 4000), numero(m.cj[2], -4000, 4000)], de: j.id }, j); return; }
  const novos = [], volta = [], fora = []; for (const q of m.mt.slice(0, 20)) { if (--j.cotaM < 0) break; const r = morto(q); if (!r) continue; const v = T.get(r.k); if (v && (v.t || !r.t)) { if (v.t) volta.push(conta1(v)); continue; } T.delete(r.k); T.set(r.k, r); novos.push(conta1(r)); } // quem enterrou primeiro vale
  for (const [cova, max] of [[false, CORPOS], [true, COVAS]]) { const L = [...T.values()].filter((r) => !!r.t === cova).sort((a, b) => a.em - b.em); for (const r of L.slice(0, Math.max(0, L.length - max))) { T.delete(r.k); fora.push(r.k); } }
  if (novos.length) espalhar(M, { mt: novos }, j); if (volta.length) j.ws.send(JSON.stringify({ mt: volta })); if (fora.length) espalhar(M, { mf: fora });
}
setInterval(() => { const t = Date.now(); for (const [k, T] of terras) { const M = mundos.get(k), fora = []; for (const r of T.values()) if (!r.t && t - r.em > APODRECE * 1000) { T.delete(r.k); fora.push(r.k); } if (fora.length) espalhar(M, { mf: fora }); if (M?.size) T.visto = t; else if (t - (T.visto || 0) > 864e5 || !T.size) terras.delete(k); } while (terras.size > 200) { const k = [...terras.keys()].find((x) => !mundos.has(x)); if (!k) break; terras.delete(k); } }, 60000).unref();
function escolher(pedido) { if (pedido) { const m = mundos.get(pedido); if (!m || m.size < POR_MUNDO) return pedido; } for (let i = 1; ; i++) { const k = String(i), m = mundos.get(k); if (!m || m.size < POR_MUNDO) return k; } }
function chegou(ws, q, u) {
  const I = ip(q); if (jogadores.size >= MAX || [...jogadores.values()].filter((j) => j.ip === I).length >= POR_IP) return ws.close(1013, 'cheio'); const pedido = (u.searchParams.get('mundo') || '').toLowerCase(), mundo = escolher(/^[a-z0-9-]{1,20}$/.test(pedido) ? pedido : ''), j = { id: hex(6), ip: I, ws, mundo, s: {}, tam: 2, falta: new Map(), saiu: [], longe: 0, vivo: true, cota: 40, t: Date.now() }, M = mundos.get(mundo) || new Map(); mundos.set(mundo, M); const T = terras.get(mundo) || new Map(); T.visto = Date.now(); terras.set(mundo, T);
  jogadores.set(j.id, j); ws.send(JSON.stringify({ eu: j.id, mundo, g: [...M.values()].filter((o) => o.s.v === 1).map((o) => [o.id, o.s]), mt: [...T.values()].map(conta1) })); M.set(j.id, j);
  ws.on('pong', () => { j.vivo = true; }); ws.on('error', () => ws.terminate());
  ws.on('message', (d, bin) => {
    const t = Date.now(); j.cota = Math.min(40, j.cota + (t - j.t) * 0.022); j.t = t; if (--j.cota < 0) { if (j.cota < -200) ws.terminate(); return; } if (bin) return; let m; try { m = JSON.parse(d.toString()); } catch { return; } if (!m || typeof m !== 'object' || Array.isArray(m)) return;
    if (Array.isArray(m.mt) || Array.isArray(m.cj)) return dosMortos(j, M, m); const p = {}, novo = { ...j.s }; for (const k of Object.keys(m)) if (CAMPOS.has(k)) { p[k] = m[k]; if (m[k] === null) delete novo[k]; else novo[k] = m[k]; } if (JSON.stringify(novo).length > 6144) return ws.send('{"x":"grande"}'); const era = j.s.v === 1; j.s = novo; if (novo.v !== 1) return;
    for (const o of M.values()) if (o !== j) { const f = o.falta.get(j.id); if (f) junta(f, p); else o.falta.set(j.id, era ? { ...p } : { ...novo }); }
  });
  ws.on('close', () => { jogadores.delete(j.id); M.delete(j.id); if (!M.size) mundos.delete(mundo); for (const o of M.values()) { o.falta.delete(j.id); o.saiu.push(j.id); } });
}
setInterval(() => { // junta o que mudou: quem está perto sabe na hora, quem está longe uma vez por segundo
  const t = Date.now(); for (const j of jogadores.values()) { if (!j.falta.size && !j.saiu.length) continue; const { ws } = j; if (ws.readyState !== 1) continue; if (ws.bufferedAmount > 1 << 21) { ws.terminate(); continue; } if (ws.bufferedAmount > 1 << 17) continue; const M = mundos.get(j.mundo), a = lugar(j.s), tudo = t - j.longe > 1000, m = []; if (tudo) j.longe = t;
    for (const [id, f] of j.falta) { const b = lugar(M.get(id)?.s || {}); if (!tudo && !(a && b && Math.hypot(a[0] - b[0], a[2] - b[2]) < PERTO)) continue; m.push([id, f]); j.falta.delete(id); } const o = {}; if (m.length) o.m = m; if (j.saiu.length) { o.s = j.saiu; j.saiu = []; } if (o.m || o.s) ws.send(JSON.stringify(o)); }
}, ECONOMIA ? 100 : 60);
setInterval(() => { for (const j of jogadores.values()) { if (!j.vivo) { j.ws.terminate(); continue; } j.vivo = false; j.ws.ping(); if (j.ws.readyState === 1) j.ws.send('{"h":1}'); } }, 10000);

const wss = new WebSocketServer({ noServer: true, maxPayload: 8192, perMessageDeflate: ECONOMIA ? { threshold: 64, zlibDeflateOptions: { level: 4, memLevel: 7 }, serverMaxWindowBits: 13, concurrencyLimit: 8 } : false }), S = http.createServer(async (q, r) => {
  r.setHeader('x-content-type-options', 'nosniff'); r.setHeader('referrer-policy', 'same-origin'); r.setHeader('x-frame-options', 'SAMEORIGIN');
  try {
    const url = new URL(q.url, 'http://x').pathname; if (!url.startsWith('/api/')) return await arquivo(q, r, url); if (!origemOk(q)) throw { http: 403, erro: 'origem' }; if (q.headers.origin && (ORIGENS.has('*') || ORIGENS.has(q.headers.origin))) { r.setHeader('access-control-allow-origin', q.headers.origin); r.setHeader('vary', 'origin'); } if (q.method === 'OPTIONS') { r.writeHead(204, { 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, PUT', 'access-control-max-age': '86400' }); return r.end(); } await api(q, r, url.slice(5));
  } catch (e) { if (!e?.http) console.error(new Date().toISOString(), e); if (r.headersSent) return r.destroy(); r.writeHead(e?.http || 500, { 'content-type': 'application/json' }); r.end(JSON.stringify({ erro: e?.erro || 'defeito' })); }
});
S.on('upgrade', (q, so, cab) => { so.on('error', () => so.destroy()); let u; try { u = new URL(q.url, 'http://x'); } catch { return so.destroy(); } if (u.pathname !== '/sala' || !origemOk(q) || freio('ws' + ip(q), 60, 60000)) { so.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n'); return; } wss.handleUpgrade(q, so, cab, (ws) => chegou(ws, q, u)); });
S.listen(PORTA, () => console.log(`VKINGS no ar: http://localhost:${PORTA}  (${fichas.size} contas guardadas em ${DADOS})`));
const fim = () => { for (const j of jogadores.values()) j.ws.close(1012, 'reinicio'); S.close(); Promise.allSettled([...filas.values()]).then(() => setTimeout(() => process.exit(0), 300)); }; process.on('SIGTERM', fim); process.on('SIGINT', fim);
