// Entrega o que o baixador (rede.js, ligado no começo do index.html) já trouxe. Sem ele, tudo é pedido do jeito comum.
import * as THREE from 'three';
export const previa = (url) => globalThis.previa?.pegar(new URL(url, document.baseURI).href) || null; // promessa de ArrayBuffer, uma vez só por endereço
const comum = THREE.FileLoader.prototype.load;
THREE.FileLoader.prototype.load = function (url, ok, anda, no) { const p = this.responseType === 'arraybuffer' && previa((this.path || '') + url); if (!p) return comum.call(this, url, ok, anda, no); const m = this.manager; m.itemStart(url); p.then((b) => { ok?.(b); m.itemEnd(url); }, () => { m.itemEnd(url); comum.call(this, url, ok, anda, no); }); };
