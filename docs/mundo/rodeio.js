// Quem persegue não fica batendo a cabeça na parede: contorna a casa pelo canto mais curto. E, em grupo, cada um tem a sua vez de atacar.
import { boxes, heightAt } from '../world.js';
const R = Math.random, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function cruza(b, a, z, m) { // o trecho a-z atravessa a casa b? devolve onde (0 a 1) ou 2
  const c = Math.cos(b.a), s = Math.sin(b.a), px = a.x - b.x, pz = a.z - b.z, dx = z.x - a.x, dz = z.z - a.z; let t0 = 0, t1 = 1;
  for (const [p, d, h] of [[px * c - pz * s, dx * c - dz * s, b.w + m], [px * s + pz * c, dx * s + dz * c, b.d + m]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(p) >= h) return 2; continue; } const u = (-h - p) / d, v = (h - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
  return t1 - t0 > 1e-3 ? t0 : 2;
}
const livre = (L, a, z, m) => { for (const b of L) if (cruza(b, a, z, m) < 2) return false; return true; };
export function aberto(a, z, m) { const mx = (a.x + z.x) / 2, mz = (a.z + z.z) / 2, r = dist(a, z) / 2 + 13; for (const b of boxes) { const x = b.x - mx, y = b.z - mz; if (x * x + y * y < r * r && cruza(b, a, z, m) < 2) return false; } return true; }
// caminho mais curto pelos cantos das casas entre dois pontos (uma lista de pontos, ou null se a frente está livre ou não há saída)
function rota(a, alvo, rad) {
  const l = dist(a, alvo), mx = (a.x + alvo.x) / 2, mz = (a.z + alvo.z) / 2, m = rad * 0.8, L = []; let bate = false; for (const b of boxes) { const x = b.x - mx, z = b.z - mz, r = l / 2 + 13; if (x * x + z * z > r * r) continue; L.push(b); if (!bate && cruza(b, a, alvo, m) < 2) bate = true; } if (!bate) return null;
  const N = [{ x: a.x, z: a.z, g: 0, de: null }], o = rad + 0.3; for (const b of L) { const c = Math.cos(b.a), s = Math.sin(b.a); for (const [i, k] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { const u = i * (b.w + o), v = k * (b.d + o), p = { x: b.x + u * c + v * s, z: b.z - u * s + v * c, g: 1e9, de: null }; if (heightAt(p.x, p.z) > -0.4 && livre(L, p, p, m)) N.push(p); } }
  for (const p of N) p.h = dist(p, alvo); for (let n = 0; n < 40; n++) {
    let p = null, f = 1e9; for (const q of N) if (!q.ok && q.g < 1e8 && q.g + q.h < f) { f = q.g + q.h; p = q; } if (!p) return null; p.ok = true;
    if (p.fim) { const R = []; for (let q = p.de; q.de; q = q.de) R.unshift(q); return R; }
    if (livre(L, p, alvo, 0.05)) N.push({ x: alvo.x, z: alvo.z, g: p.g + p.h, h: 0, de: p, fim: true }); for (const q of N) if (!q.ok && !q.fim) { const g = p.g + dist(p, q); if (g < q.g && livre(L, p, q, p.de ? m : rad * 0.45)) { q.g = g; q.de = p; } }
  } return null;
}
// o próximo ponto do caminho até o alvo: o próprio alvo, se a frente estiver livre, ou o canto da casa que atrapalha
export function contorno(e, alvo, rad, dt, folga = 0.5) {
  e.ctT = (e.ctT ?? R() * 0.3) - dt; const a = e.pos; if (e.rota) { while (e.rota.length && dist(a, e.rota[0]) < folga) e.rota.shift(); if (!e.rota.length) { e.rota = null; e.ctT = 0; } }
  if (e.ctT <= 0) { e.ctT = 0.7 + R() * 0.2; e.rotaT = (e.rotaT || 0) - 0.8; const vale = e.rota && e.rotaT > 0 && !(e.preso > 0) && dist(alvo, e.rotaA) < 3; /* decidido o lado, vai até o fim; só larga se o alvo mudar de lugar ou se a frente abrir */ if (!vale || dist(a, alvo) < 45 && aberto(a, alvo, rad * 0.8)) { e.rota = dist(a, alvo) < 45 ? rota(a, alvo, rad) : null; e.rotaT = 6; e.rotaA = { x: alvo.x, z: alvo.z }; } } return e.rota?.[0] || alvo;
}
export function muro(a, z) { // há parede entre os dois? Nem machado nem garra passa por ela
  for (const b of boxes) { const x = a.x - b.x, y = a.z - b.z, r = b.w + b.d + 5; if (x * x + y * y > r * r || b.baixo && b.baixo < 1.4) continue; if (cruza(b, a, z, -0.04) < 2) return true; } return false;
}

// ---------- a vez de cada um ----------
const LUTA = ['chase', 'attack', 'stun', 'rise'];
export function vez(e, pl, G) { // dois a quatro avançam, conforme o tamanho do grupo; os outros rodeiam, e quem esperou mais entra quando um deles bate
  if (e.vezAte > G.time) return true; if (e.vezT > G.time) return false; e.vezT = G.time + 0.12 + R() * 0.1; let n = 0, na = 0; const meu = e.esperou ?? 0;
  for (const q of G.enemies) if (q !== e && q.alive && !q.K.chefe && !q.arqueiro && (q.alvo || G.pl) === pl && LUTA.includes(q.state) && dist(q.pos, pl.pos) < 13) { n++; if (q.vezAte > G.time && q.state !== 'stun') na++; }
  if (n < 2) { e.vezAte = G.time + 0.4; return true; } if (na >= (n > 4 ? 4 : n > 3 ? 3 : 2)) return false; for (const q of G.enemies) if (q !== e && q.alive && q.state === 'chase' && !(q.vezAte > G.time) && !q.K.chefe && !q.arqueiro && (q.alvo || G.pl) === pl && (q.esperou ?? 0) < meu - 0.01 && dist(q.pos, pl.pos) < 7) return false;
  e.vezAte = G.time + 4.5 + R(); e.cd = Math.min(e.cd, 0.2); return true;
}
export function bateu(e, G) { e.vezAte = 0; e.esperou = G.time; }
