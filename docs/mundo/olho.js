// Onde a câmera cabe: a distância livre atrás do herói e, quando não há espaço, a partir de onde a parede deixa de ser desenhada.
import { boxes, pedras, heightAt } from '../world.js';
const PERTO = 0.24, r = { d: 0, lado: 0, teto: 0 }, perto = [];
// distância (em t) até a reta entrar no retângulo; -1 se já começa dentro, 9 se não bate
function entra(b, px, pz, dx, dz, fw, fd) {
  const c = b.c, s = b.s, u = px * c - pz * s, v = px * s + pz * c, du = dx * c - dz * s, dv = dx * s + dz * c; let a = -9, z = 9;
  for (const [p, d, m] of [[u, du, b.w + fw], [v, dv, b.d + fd]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(p) >= m) return 9; continue; } const t0 = (-m - p) / d, t1 = (m - p) / d; a = Math.max(a, Math.min(t0, t1)); z = Math.min(z, Math.max(t0, t1)); }
  return a >= z || z <= 0 || a > 1 ? 9 : a < 0 ? -1 : a;
}
const tapa = (b, x, y, z) => { const h = y - heightAt(x, z); return h < 5 && !(b.baixo && h > b.baixo); };
export function recuar(at, sx, sz, cp, sp, want, lado) { // devolve a distância boa (d, nunca menos de 1,5 m), a da parede (teto) e o deslocamento de ombro que cabe
  perto.length = 0; const R = want + 1.6; for (const b of boxes) { const x = at.x - b.x, z = at.z - b.z, q = Math.max(b.w, b.d) * 1.42 + R; if (x * x + z * z < q * q) perto.push({ b, x, z, w: b.w, d: b.d, c: Math.cos(b.a), s: Math.sin(b.a) }); }
  if (lado > 0) for (const o of perto) { const t = entra(o, o.x, o.z, sz * lado, -sx * lado, PERTO, PERTO); if (t >= 0 && t < 1 && tapa(o.b, at.x + sz * lado * t, at.y, at.z - sx * lado * t)) lado = Math.max(0, lado * t - 0.02); } // o ombro não atravessa a parede ao lado
  const X = at.x + sz * lado, Z = at.z - sx * lado, dx = sx * cp * want, dz = sz * cp * want; let d = 1, teto = 1;
  for (const o of perto) {
    const x = o.x + X - at.x, z = o.z + Z - at.z; let t = entra(o, x, z, dx, dz, PERTO, PERTO); if (t < 0) { t = entra(o, x, z, dx, dz, 0.06, 0.06); if (t < 0) continue; } if (t < teto && tapa(o.b, X + dx * t, at.y + sp * want * t, Z + dz * t)) teto = t;
    const l = entra(o, x, z, dx, dz, 0.6, 0.5); if (l < 0) { if (tapa(o.b, X + dx * t, at.y + sp * want * t, Z + dz * t)) d = Math.min(d, Math.max(0, t)); } else if (l < d && tapa(o.b, X + dx * l, at.y + sp * want * l, Z + dz * l)) d = l; // folga do beiral; encostado na parede, vale só a parede
  }
  for (let i = 1; i <= 16; i++) { const k = i / 16; if (k > teto) break; const x = X + dx * k, z = Z + dz * k, y = at.y + sp * want * k, h = heightAt(x, z); if (h + 0.25 > y) { d = Math.min(d, k - 1 / 16); break; } let bate = false; if (y - h < 3) for (const [a, b, q] of pedras(x, z) || []) if (q >= 0.6 && Math.hypot(x - a, z - b) < q + 0.15) { bate = true; break; } if (bate) { teto = Math.min(teto, k - 1 / 16); d = Math.min(d, teto); break; } }
  r.teto = teto < 1 ? teto * want : 99; r.d = Math.max(1.5, d * want); r.lado = lado; return r;
}
