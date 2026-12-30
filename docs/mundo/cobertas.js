// O que a física não conhece mas a câmera não pode atravessar: telhados, beirais, empenas, escoras e pilhas de tora.
// Cada modelo vira uma grade grossa de casas ocupadas (um bit cada), repetida em cada lugar onde ele aparece. As do mapa vêm prontas de cobertas.bin, feito por
// tools/cobertas-gerar.js. Se o mapa mudou e o arquivo não, ele é descartado e as grades são tecidas aqui, um pouco por quadro, com o jogo já aberto; até ficarem prontas
// valem só as caixas da física. As obras do jogador entram e saem uma a uma, do mesmo jeito.
import * as THREE from 'three';
const V = 0.25, FOLGA = 0.2, ALTO = 9, CASA = 8, FEITO = 0x31424f43, lugares = new Map(), chave = (a, b) => a * 100003 + b, SERVE = /^obra:(tabua|palha|telha|casca|cantaria|reboco)$/, c = new THREE.Vector3();
const serve = (m) => { const k = m.customProgramCacheKey?.() || ''; return m.name ? SERVE.test(m.name) && !/tronco/.test(k) : /^pedra/.test(k); };
const pecas = (raiz) => { const L = [], sim = new Map(); raiz.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material)) return; const m = o.material; if (!sim.has(m)) sim.set(m, serve(m)); if (sim.get(m)) L.push(o); }); return L; };
export const estado = { marca: 0, origem: 'nada', grades: [], postos: [] }; // o que vale para o mapa (lido também pelo gerador)
let doMapa = null; const fila = [], prontas = new WeakMap();
const arquivo = fetch(new URL('./cobertas.bin', import.meta.url)).then((r) => (r.ok ? new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : null)).catch(() => null);

function* grade(g) {
  const P = g.attributes.position, I = g.index; if (!g.boundingBox) { g.computeBoundingBox(); yield; } const b = g.boundingBox, x0 = b.min.x - 0.3, y0 = Math.max(b.min.y, -2) - 0.3, z0 = b.min.z - 0.3, nx = Math.ceil((b.max.x + 0.3 - x0) / V), ny = Math.ceil((Math.min(b.max.y, ALTO) + 0.3 - y0) / V), nz = Math.ceil((b.max.z + 0.3 - z0) / V); if (nx * ny * nz > 3e6 || ny < 1) return null;
  const O = new Uint8Array((nx * ny * nz + 7) >> 3), F = new Uint8Array(nx * ny * nz), marca = (x, y, z) => { const i0 = Math.max(0, (x - FOLGA - x0) / V | 0), i1 = Math.min(nx - 1, (x + FOLGA - x0) / V | 0), j0 = Math.max(0, (y - FOLGA - y0) / V | 0), j1 = Math.min(ny - 1, (y + FOLGA - y0) / V | 0), k0 = Math.max(0, (z - FOLGA - z0) / V | 0), k1 = Math.min(nz - 1, (z + FOLGA - z0) / V | 0), f = (j0 * nz + k0) * nx + i0, bit = 1 << (i1 - i0 > 1 ? 1 : 0) + (j1 - j0 > 1 ? 2 : 0) + (k1 - k0 > 1 ? 4 : 0); if (F[f] & bit) return; F[f] |= bit; for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) { const n = (j * nz + k) * nx + i; O[n >> 3] |= 1 << (n & 7); } };
  yield; const n = (I ? I.count : P.count) / 3; let ux = 1e9, uy = 0, uz = 0, feito = 0; for (let t = 0; t < n; t++) { if (++feito > 120) { feito = 0; yield; } const a = I ? I.getX(t * 3) : t * 3, c = I ? I.getX(t * 3 + 1) : t * 3 + 1, d = I ? I.getX(t * 3 + 2) : t * 3 + 2, ax = P.getX(a), ay = P.getY(a), az = P.getZ(a), bx = P.getX(c) - ax, by = P.getY(c) - ay, bz = P.getZ(c) - az, cx = P.getX(d) - ax, cy = P.getY(d) - ay, cz = P.getZ(d) - az, l = Math.max(Math.hypot(bx, by, bz), Math.hypot(cx, cy, cz), Math.hypot(bx - cx, by - cy, bz - cz)), m = l < 0.3 ? 1 : Math.min(60, Math.ceil(l / 0.3)); if (m === 1) { if (Math.abs(ax - ux) + Math.abs(ay - uy) + Math.abs(az - uz) < 0.08) continue; marca(ax, ay, az); ux = ax; uy = ay; uz = az; continue; } feito += m * m >> 2; for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) marca(ax + (bx * i + cx * j) / m, ay + (by * i + cy * j) / m, az + (bz * i + cz * j) / m); }
  return { O, nx, ny, nz, x0, y0, z0 };
}
const casas = (l, f) => { for (let i = Math.floor((l.x - l.r) / CASA); i <= Math.floor((l.x + l.r) / CASA); i++) for (let j = Math.floor((l.z - l.r) / CASA); j <= Math.floor((l.z + l.r) / CASA); j++) f(chave(i, j)); };
const por = (l) => casas(l, (k) => { if (!lugares.has(k)) lugares.set(k, []); lugares.get(k).push(l); });
function* tecer(L, postos) { // L: malhas; postos: onde anotar o que entrou
  for (const o of L) { const g = o.geometry; if (!g.boundingSphere) { g.computeBoundingSphere(); yield; } const r = g.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis(); if (r < 1.4 || r > 26) continue;
    if (!prontas.has(g)) prontas.set(g, yield* grade(g)); const q = prontas.get(g); if (!q) continue; c.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld); const l = { q, e: o.matrixWorld.clone().invert().elements, x: c.x, z: c.z, r, r2: (r + 0.4) ** 2 }; postos.push(l); por(l); yield; }
}
export function avancar(ms = 1) { // por quadro: nada a fazer, nada se gasta
  if (!fila.length) return; const t = performance.now(); do { if (fila[0].passo.next().done) { fila.shift().fim?.(); if (!fila.length) return; } } while (performance.now() - t < ms);
}

// ---------- o mapa ----------
function marcar(L) { // resumo barato de tudo o que entra: modelo, lugar e giro de cada peça, em qualquer ordem
  let h = L.length | 0; for (const o of L) { let n = o.geometry.attributes.position.count + (o.geometry.index?.count || 0) * 31, s = o.material.name.length; for (let p = o; p; p = p.parent) { const a = p.position, q = p.quaternion; s = Math.imul(s, 31) + Math.round(a.x * 20) + Math.imul(Math.round(a.y * 20), 7919) + Math.imul(Math.round(a.z * 20), 104729) + Math.round(Math.abs(q.y) * 200) * 613 | 0; } h = h + Math.imul(n ^ s, 2654435761) | 0; } return h >>> 0;
}
export async function cobrir(raiz) { // antes de as peças serem juntadas em malhas grandes (cenario/assentar.js); aqui só se anota quem são
  doMapa = pecas(raiz); estado.marca = marcar(doMapa); const b = await arquivo; try { if (b && abrir(b)) { doMapa = null; return; } } catch (e) { console.warn('Cobertas:', e); }
  console.warn('mundo/cobertas.bin não é deste mapa: refaça com tools/cobertas-gerar.js'); estado.origem = 'tecendo'; const L = doMapa; doMapa = null; for (const o of L) if (o.parent) o.updateWorldMatrix(true, false);
  fila.unshift({ passo: tecer(L, estado.postos), fim: () => { estado.grades = [...new Set(estado.postos.map((l) => l.q))]; estado.origem = 'tecida'; } });
}
function abrir(b) { // [FEITO, marca, grades, postos] [x0 y0 z0 nx ny nz]... [grade x z r inversa(12)]... bits
  const U = new Uint32Array(b, 0, 4); if (U[0] !== FEITO || U[1] !== estado.marca) return false; const F = new Float32Array(b, 16, U[2] * 6 + U[3] * 16); let n = 16 + F.byteLength; const Q = [];
  for (let i = 0; i < U[2]; i++) { const [x0, y0, z0, nx, ny, nz] = F.subarray(i * 6, i * 6 + 6), t = (nx * ny * nz + 7) >> 3; Q.push({ O: new Uint8Array(b, n, t), nx, ny, nz, x0, y0, z0 }); n += t; }
  for (let i = 0, k = U[2] * 6; i < U[3]; i++, k += 16) { const r = F[k + 3], l = { q: Q[F[k]], x: F[k + 1], z: F[k + 2], r, r2: (r + 0.4) ** 2, e: [F[k + 4], F[k + 5], F[k + 6], 0, F[k + 7], F[k + 8], F[k + 9], 0, F[k + 10], F[k + 11], F[k + 12], 0, F[k + 13], F[k + 14], F[k + 15], 1] }; por(l); estado.postos.push(l); }
  estado.grades = Q; estado.origem = 'arquivo'; return true;
}

// ---------- obras do jogador e dos vizinhos ----------
export function cobrirObra(v) { v.g.updateMatrixWorld(true); v.postos = []; v.tecendo = { passo: tecer(pecas(v.g), v.postos) }; fila.push(v.tecendo); }
export function descobrirObra(v) { const i = fila.indexOf(v.tecendo); if (i >= 0) fila.splice(i, 1); for (const l of v.postos || []) casas(l, (k) => { const L = lugares.get(k), n = L ? L.indexOf(l) : -1; if (n >= 0) L.splice(n, 1); }); v.postos = []; }

export function coberto(x, y, z) { // este ponto está dentro (ou rente) de telhado, beiral ou escora?
  const L = lugares.get(chave(Math.floor(x / CASA), Math.floor(z / CASA))); if (!L) return false;
  for (const l of L) { const dx = x - l.x, dz = z - l.z; if (dx * dx + dz * dz > l.r2) continue; const { q, e } = l, j = (e[1] * x + e[5] * y + e[9] * z + e[13] - q.y0) / V; if (j < 0 || j >= q.ny) continue; const i = (e[0] * x + e[4] * y + e[8] * z + e[12] - q.x0) / V, k = (e[2] * x + e[6] * y + e[10] * z + e[14] - q.z0) / V; if (i < 0 || k < 0 || i >= q.nx || k >= q.nz) continue; const n = ((j | 0) * q.nz + (k | 0)) * q.nx + (i | 0); if (q.O[n >> 3] >> (n & 7) & 1) return true; }
  return false;
}
