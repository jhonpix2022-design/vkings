// Texturas da água, calculadas na carga: a encrespação do vento (soma de ondas que se repete sem emenda) e a renda da espuma.
import * as THREE from 'three';
const N = 256, TAU = Math.PI * 2; let s = 4711; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
function pronta(d) { const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }
// RG: inclinação (±3,2 desvios), B: altura, A: inclinação ao quadrado. No longe a média das miudezas vira brilho espalhado em vez de chuvisco
export function encrespado() {
  const X = new Float32Array(N * N), Z = new Float32Array(N * N), H = new Float32Array(N * N), sx = new Float32Array(N), cx = new Float32Array(N), sz = new Float32Array(N), cz = new Float32Array(N);
  for (let w = 0; w < 64; w++) {
    const m = 2 * 24 ** (w / 63), a = (rnd() - 0.5) * 2.5 + (rnd() < 0.18 ? Math.PI / 2 : 0), kx = Math.round(Math.cos(a) * m), kz = Math.round(Math.sin(a) * m); if (!kx && !kz) continue; const k = Math.hypot(kx, kz), f = rnd() * TAU, i = (0.6 + rnd() * 0.8) * Math.cos(a) ** 2 + 0.25, h = i / k;
    for (let q = 0; q < N; q++) { const u = kx * q / N * TAU + f, v = kz * q / N * TAU; sx[q] = Math.sin(u); cx[q] = Math.cos(u); sz[q] = Math.sin(v); cz[q] = Math.cos(v); }
    const gx = i * kx / k, gz = i * kz / k; for (let j = 0, p = 0; j < N; j++) for (let q = 0; q < N; q++, p++) { const S = sx[q] * cz[j] + cx[q] * sz[j], C = cx[q] * cz[j] - sx[q] * sz[j]; X[p] += C * gx; Z[p] += C * gz; H[p] += S * h; }
  }
  let v = 0, hm = 0; for (let p = 0; p < N * N; p++) { v += X[p] * X[p] + Z[p] * Z[p]; hm = Math.max(hm, Math.abs(H[p])); } const e = 1 / Math.sqrt(v / (2 * N * N)), d = new Uint8Array(N * N * 4), b = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));
  for (let p = 0; p < N * N; p++) { const x = X[p] * e, z = Z[p] * e; d[p * 4] = b(x / 6.4 + 0.5); d[p * 4 + 1] = b(z / 6.4 + 0.5); d[p * 4 + 2] = b(H[p] / hm * 0.5 + 0.5); d[p * 4 + 3] = b((x * x + z * z) / 10); } return pronta(d);
}
// R: fios entre bolhas grandes e médias, G: bolhinhas, B: manchas largas, A: fios finos
export function rendada() {
  const cel = (n) => { const P = Array.from({ length: n * n }, () => [rnd(), rnd()]); return (x, y) => { x = (x % 1 + 1) % 1 * n; y = (y % 1 + 1) % 1 * n; const i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const q = P[((j + v + n) % n) * n + (i + u + n) % n], X = i + u + q[0] - x, Y = j + v + q[1] - y, D = X * X + Y * Y; if (D < a) { b = a; a = D; } else if (D < b) b = D; } a = Math.sqrt(a); return [a, Math.sqrt(b) - a]; }; };
  const val = (n) => { const P = Array.from({ length: n * n }, rnd); return (x, y) => { x = (x % 1 + 1) % 1 * n; y = (y % 1 + 1) % 1 * n; const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), q = (a, b) => P[(b % n) * n + a % n]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; };
  const A = cel(6), B = cel(15), C = cel(46), v4 = val(4), v9 = val(9), v20 = val(20), d = new Uint8Array(N * N * 4), fio = (x, k) => Math.max(0, 1 - x / k) ** 1.6;
  for (let j = 0, p = 0; j < N; j++) for (let i = 0; i < N; i++, p += 4) { const x = i / N, y = j / N, m = v4(x, y) * 0.5 + v9(x, y) * 0.32 + v20(x, y) * 0.18, wx = x + (v9(x + 0.3, y) - 0.5) * 0.17 + (v20(x, y + 0.2) - 0.5) * 0.06, wy = y + (v9(x, y + 0.6) - 0.5) * 0.17 + (v20(x + 0.5, y) - 0.5) * 0.06, falha = Math.max(0, Math.min(1, (v20(x + 0.7, y + 0.1) * 0.6 + v9(y, x) * 0.4 - 0.22) * 2.1)), a = A(wx, wy)[1], b = B(wx, wy)[1], c = C(x, y); d[p] = 255 * Math.min(1, fio(a, 0.2 + falha * 0.3) * (0.25 + 0.75 * falha) + fio(b, 0.42) * 0.5 * (1.15 - falha)); d[p + 1] = 255 * Math.max(0, 1 - c[0] * 1.5); d[p + 2] = 255 * m; d[p + 3] = 255 * fio(b, 0.5) * (0.3 + 0.7 * falha); } return pronta(d);
}
