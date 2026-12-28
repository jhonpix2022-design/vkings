// Solda: vértices idênticos, bit a bit, viram um só. O desenho sai igual; a memória e o trabalho da placa de vídeo caem para cerca de um terço.
import * as THREE from 'three';
const feitas = new WeakSet(); let tab = new Int32Array(64);
export function soldar(g) { // na própria geometria, antes de ela ir para a placa de vídeo
  if (!g || feitas.has(g)) return g; feitas.add(g); const A = Object.entries(g.attributes), p = g.attributes.position; if (!p || g.isInstancedBufferGeometry || Object.keys(g.morphAttributes).length || g.drawRange.count !== Infinity) return g; const n = p.count; if (n < 12) return g;
  for (const [, a] of A) if (a.isInterleavedBufferAttribute || a.isInstancedBufferAttribute || a.count !== n || a.usage !== THREE.StaticDrawUsage || a.updateRanges.length || !(a.array instanceof Float32Array)) return g; // só o que é simples e parado
  let cap = 64; while (cap < n * 1.6) cap *= 2; if (tab.length < cap) tab = new Int32Array(cap); tab.fill(-1, 0, cap); const m = cap - 1, novo = new Uint32Array(n), de = new Uint32Array(n); let u = 0;
  const U = A.map(([, a]) => new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.length)), S = A.map(([, a]) => a.itemSize), na = U.length;
  for (let i = 0; i < n; i++) {
    let h = 0; for (let k = 0; k < na; k++) { const x = U[k], s = S[k]; for (let j = i * s, f = j + s; j < f; j++) { h = Math.imul(h ^ x[j], 0x9E3779B1); h ^= h >>> 15; } } h &= m;
    for (;;) { const q = tab[h]; if (q < 0) { tab[h] = i; de[u] = i; novo[i] = u++; break; } let igual = true; for (let k = 0; k < na && igual; k++) { const x = U[k], s = S[k]; for (let j = 0, a = i * s, b = q * s; j < s; j++) if (x[a + j] !== x[b + j]) { igual = false; break; } } if (igual) { novo[i] = novo[q]; break; } h = (h + 1) & m; }
  }
  if (u > n * 0.8) return g; const ix = g.index?.array, c = ix ? ix.length : n, I = u > 65535 ? new Uint32Array(c) : new Uint16Array(c); for (let i = 0; i < c; i++) I[i] = novo[ix ? ix[i] : i];
  A.forEach(([k, a], q) => { const s = a.itemSize, f = new Float32Array(u * s), x = a.array; for (let i = 0, w = 0; i < u; i++) for (let j = 0, b = de[i] * s; j < s; j++) f[w++] = x[b + j]; const y = new THREE.BufferAttribute(f, s, a.normalized); y.name = a.name; U[q] = null; g.setAttribute(k, y); }); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
export function soldarCena(raiz) { raiz.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) soldar(o.geometry); }); tab = new Int32Array(64); }
