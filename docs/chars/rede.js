// Baixador: roda ao lado da página (Worker). A rede continua trabalhando enquanto a página monta o mundo; antes ela parava por vários segundos.
// Recebe { lista } (endereços completos, na ordem) ou { ja } (este passa na frente). Devolve { lista }, { u, b } ou { u, erro }.
const fila = [], cedo = (u) => /\/cenario\//.test(u); let ativos = 0, solo = 0; // o cenário vem primeiro e sozinho: sem ele o mundo não começa a ser montado; o resto desce durante a montagem
const girar = () => { while (ativos < 4 && fila.length && (cedo(fila[0]) || !solo)) { const u = fila.shift(), c = cedo(u); ativos++; solo += c; um(u).finally(() => { ativos--; solo -= c; girar(); }); } };
const PARADO = 20000; // tanto tempo sem chegar nada: a ligação travou, começa de novo
async function pegar(u, vez = 0) {
  const c = new AbortController(); let t = 0; const vivo = () => { clearTimeout(t); t = setTimeout(() => c.abort(), PARADO); }; vivo();
  try {
    const r = await fetch(u, { priority: 'low', signal: c.signal }); if (!r.ok) throw Object.assign(new Error(r.status), { fixo: r.status < 500 && r.status !== 408 && r.status !== 429 }); const l = r.body.getReader(), L = [], tot = +r.headers.get('content-length') || 0; let n = 0, dito = 0;
    for (;;) { const { done, value } = await l.read(); if (done) break; vivo(); L.push(value); n += value.length; if (performance.now() - dito > 250) { dito = performance.now(); postMessage({ anda: u.replace(/\.gz$/, ''), n, tot }); } } const b = new Uint8Array(n); let i = 0; for (const x of L) { b.set(x, i); i += x.length; } return b.buffer;
  } catch (e) { if (e.fixo || vez > 2) throw e; await new Promise((ok) => setTimeout(ok, 800 * 2 ** vez)); return pegar(u, vez + 1); } finally { clearTimeout(t); }
}
async function aberto(u) { const b = await pegar(u), m = new Uint8Array(b, 0, 2); return m[0] === 31 && m[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; } // cópia comprimida (.gz): os mesmos bytes, metade do caminho; há servidor que já entrega aberta
async function um(url) {
  const u = url.replace(/\.gz$/, '');
  try {
    const b = u === url ? await pegar(u) : await aberto(url).catch(() => pegar(u));
    if (/manifesto\.json$/.test(u)) { const l = (JSON.parse(new TextDecoder().decode(b)).abertura || []).map((n) => new URL(n, u).href); if (l.length) { postMessage({ lista: l }); const i = fila.findIndex((x) => /\/fauna\//.test(x)); fila.splice(i < 0 ? fila.length : i, 0, ...l); } } // os pacotes de quem aparece primeiro
    postMessage({ u, b }, [b]);
  } catch (e) { postMessage({ u, erro: String(e) }); }
}
onmessage = ({ data }) => { if (data.lista) fila.push(...data.lista); const i = data.ja ? fila.findIndex((x) => x === data.ja || x === data.ja + '.gz') : -1; if (i > 0) fila.unshift(...fila.splice(i, 1)); girar(); };
