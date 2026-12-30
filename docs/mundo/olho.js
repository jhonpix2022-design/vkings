// Onde a câmera cabe: a distância livre atrás do herói e, quando não há espaço, a partir de onde a parede deixa de ser desenhada.
import { boxes, pedras, heightAt } from '../world.js'; import { coberto } from './cobertas.js';
const PERTO = 0.24, MENOS = 0.95, r = { d: 0, lado: 0, teto: 0 }, perto = [];
// distância (em t) até a reta entrar no retângulo; -1 se já começa dentro, 9 se não bate
function entra(b, px, pz, dx, dz, fw, fd) {
  const c = b.c, s = b.s, u = px * c - pz * s, v = px * s + pz * c, du = dx * c - dz * s, dv = dx * s + dz * c; let a = -9, z = 9;
  for (const [p, d, m] of [[u, du, b.w + fw], [v, dv, b.d + fd]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(p) >= m) return 9; continue; } const t0 = (-m - p) / d, t1 = (m - p) / d; a = Math.max(a, Math.min(t0, t1)); z = Math.min(z, Math.max(t0, t1)); }
  return a >= z || z <= 0 || a > 1 ? 9 : a < 0 ? -1 : a;
}
const vizinhas = [], ult = { x: 1e9, z: 0, R: 0, n: 0, fim: null, vez: 0 }; // as paredes em volta do herói: a lista inteira só é percorrida quando ele anda, quando uma obra muda ou a cada 15 quadros
function vizinhar(at, want) {
  const n = boxes.length; if ((at.x - ult.x) ** 2 + (at.z - ult.z) ** 2 < 2.25 && want <= ult.R && n === ult.n && boxes[n - 1] === ult.fim && ++ult.vez < 15) return;
  ult.x = at.x; ult.z = at.z; ult.R = want + 0.5; ult.n = n; ult.fim = boxes[n - 1]; ult.vez = 0; vizinhas.length = 0; for (const b of boxes) { const x = at.x - b.x, z = at.z - b.z, q = Math.max(b.w, b.d) * 1.42 + want + 7; if (x * x + z * z < q * q) vizinhas.push({ b, x: 0, z: 0, w: b.w, d: b.d, c: Math.cos(b.a), s: Math.sin(b.a), q: Math.max(b.w, b.d) * 1.42 }); }
}
const tapa = (b, x, y, z) => { const h = y - heightAt(x, z); return h < 5 && !(b.baixo && h > b.baixo + (b.baixo >= 2 ? 0.5 : 0)); }; // parede de galpão vai até o telhado
export function vao(c) { // folga entre a câmera e a parede alta mais próxima
  let m = 1.7; for (const o of vizinhas) { const b = o.b; if (b.baixo) continue; const x = c.x - b.x, z = c.z - b.z, q = o.q + 2; if (x * x + z * z > q * q) continue; const s = o.s, k = o.c, u = Math.abs(x * k - z * s) - b.w, v = Math.abs(x * s + z * k) - b.d; m = Math.min(m, Math.hypot(Math.max(u, 0), Math.max(v, 0)) - 0.25); } return Math.max(0, m);
}
export function recuar(at, sx, sz, cp, sp, want, lado) { // ombro direito; se ali só cabe a câmera dentro de parede e o esquerdo está livre, passa para o esquerdo (mao = -1)
  vizinhar(at, want); perto.length = 0; for (const o of vizinhas) { o.x = at.x - o.b.x; o.z = at.z - o.b.z; const q = o.q + want + 1.6; if (o.x * o.x + o.z * o.z < q * q) perto.push(o); }
  medir(at, sx, sz, cp, sp, want, lado); r.mao = 1; if (r.cheio && lado > 0.1) { const { d, teto, muro, lado: l } = r; medir(at, sx, sz, cp, sp, want, -lado); if (r.lado > -0.3 || r.cheio && (r.muro || !muro)) { r.d = d; r.teto = teto; r.lado = l; } else { r.lado = -r.lado; r.mao = -1; } } return r;
}
function medir(at, sx, sz, cp, sp, want, lado) { // devolve a distância boa (d, nunca menos de MENOS), a da parede (teto) e o deslocamento de ombro que cabe
  if (lado) for (const o of perto) { const t = entra(o, o.x, o.z, sz * lado, -sx * lado, PERTO, PERTO); if (t >= 0 && t < 1 && tapa(o.b, at.x + sz * lado * t, at.y, at.z - sx * lado * t)) lado = Math.sign(lado) * Math.max(0, Math.abs(lado) * t - 0.02); } // o ombro não atravessa a parede ao lado
  const X = at.x + sz * lado, Z = at.z - sx * lado, dx = sx * cp * want, dz = sz * cp * want; let d = 1, teto = 1;
  for (const o of perto) {
    const x = o.x + X - at.x, z = o.z + Z - at.z; let t = entra(o, x, z, dx, dz, PERTO, PERTO); if (t < 0) { t = entra(o, x, z, dx, dz, 0.06, 0.06); if (t < 0) continue; } if (t < teto && tapa(o.b, X + dx * t, at.y + sp * want * t, Z + dz * t)) teto = t;
    const l = entra(o, x, z, dx, dz, 0.6, 0.5); if (l < 0) { if (tapa(o.b, X + dx * t, at.y + sp * want * t, Z + dz * t)) d = Math.min(d, Math.max(0, t)); } else if (l < d && tapa(o.b, X + dx * l, at.y + sp * want * l, Z + dz * l)) d = l; // folga do beiral; encostado na parede, vale só a parede
  }
  for (let i = 1; i <= 16; i++) { const k = i / 16; if (k > teto) break; const x = X + dx * k, z = Z + dz * k, y = at.y + sp * want * k, h = heightAt(x, z); if (h + 0.25 > y) { d = Math.min(d, k - 1 / 16); break; } let bate = false; if (y - h < 3) for (const [a, b, q] of pedras(x, z) || []) if (q >= 0.6 && Math.hypot(x - a, z - b) < q + 0.15) { bate = true; break; } if (bate) { teto = Math.min(teto, k - 1 / 16); d = Math.min(d, teto); break; } }
  let D = Math.max(d * want, Math.min(1.5, teto * want - 0.02)), T = teto < 1 ? teto * want : 99; while (D > MENOS && coberto(X + sx * cp * D, at.y + sp * D, Z + sz * cp * D)) D -= 0.15; // dentro de telhado, beiral ou escora: chega mais perto
  r.muro = teto * want < 1.5; r.cheio = D < MENOS; if (r.cheio) { D = 1.5; T = Math.min(T, 0.75); } // sem lugar livre atrás do herói, o que fica entre ele e a câmera não é desenhado
  r.teto = T; r.d = D; r.lado = lado;
}
