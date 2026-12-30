// Entrega o que o baixador (rede.js, ligado no começo do index.html) já trouxe. Sem ele, tudo é pedido do jeito comum.
import * as THREE from 'three';
export const previa = (url) => globalThis.previa?.pegar(new URL(url, document.baseURI).href) || null; // promessa de ArrayBuffer, uma vez só por endereço
// pedido comum que não fica pendurado: sem nada chegando por 20 s, ou com a rede caída, tenta de novo
export async function baixar(u, vez = 0) {
  const c = new AbortController(); let t = 0; const vivo = () => { clearTimeout(t); t = setTimeout(() => c.abort(), 20000); }; vivo();
  try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw Object.assign(new Error('resposta ' + r.status), { fixo: r.status < 500 && r.status !== 408 && r.status !== 429 }); if (!r.body) return await r.arrayBuffer(); const l = r.body.getReader(), L = []; let n = 0; for (;;) { const { done, value } = await l.read(); if (done) break; vivo(); L.push(value); n += value.length; } const b = new Uint8Array(n); let i = 0; for (const x of L) { b.set(x, i); i += x.length; } return b.buffer; }
  catch (e) { if (globalThis.abertura) globalThis.abertura.rede = 1; if (e.fixo || vez > 2) throw e; await new Promise((ok) => setTimeout(ok, 800 * 2 ** vez)); return baixar(u, vez + 1); } finally { clearTimeout(t); }
}
// um bicho cujo arquivo não chegou usa o corpo de outro parecido: a fauna inteira não some por causa dele
export async function comReserva(nomes, um, modelos) { const r = await Promise.allSettled(nomes.map(um)), ruim = r.findIndex((x) => x.reason), b = nomes.find((n, i) => !r[i].reason); if (ruim >= 0 && !b) throw r[ruim].reason; r.forEach((x, i) => { if (x.reason) { console.warn('Sem o modelo de', nomes[i]); modelos[nomes[i]] = modelos[b]; } }); }
const comum = THREE.FileLoader.prototype.load;
THREE.FileLoader.prototype.load = function (url, ok, anda, no) { const u = (this.path || '') + url; const texto = !this.responseType || this.responseType === 'text'; if (!texto && this.responseType !== 'arraybuffer' || this.mimeType || /^(blob|data):/.test(u)) return comum.call(this, url, ok, anda, no); const m = this.manager; m.itemStart(url); (!texto && previa(u)?.catch(() => baixar(u)) || baixar(u)).then((b) => { ok?.(texto ? new TextDecoder().decode(b) : b); m.itemEnd(url); }, (e) => { if (no) no(e); else console.error(e); m.itemError(url); m.itemEnd(url); }); };
