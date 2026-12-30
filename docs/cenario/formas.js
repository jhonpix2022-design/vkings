// Ferramentas de modelagem: vigas chanfradas, toras, varreduras e pedras, agrupadas por material.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rnd, lerp, clamp } from '../world.js';
export const rr = (a, b) => a + rnd() * (b - a);
const col = new THREE.Color();
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export function n3(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), f = (a, b, c) => h3(i + a, j + b, k + c); return lerp(lerp(lerp(f(0, 0, 0), f(1, 0, 0), u), lerp(f(0, 1, 0), f(1, 1, 0), u), v), lerp(lerp(f(0, 0, 1), f(1, 0, 1), u), lerp(f(0, 1, 1), f(1, 1, 1), u), v), w); }

export function pintar(g, c = '#ffffff', f) { const p = g.attributes.position, a = new Float32Array(p.count * 3); col.set(c); const { r, g: v, b } = col; for (let i = 0, j = 0; i < p.count; i++) { const k = f ? f(p.getX(i), p.getY(i), p.getZ(i)) : 1; a[j++] = r * k; a[j++] = v * k; a[j++] = b * k; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
const plano = (g) => { const q = g.index ? g.toNonIndexed() : g; for (const k in q.attributes) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.deleteAttribute(k); return q; };

// viga de madeira com quinas gastas; o veio segue o lado maior e cada viga usa uma tábua da textura
export function viga(w, h, d, { q = 0.02, cor = '#ffffff', suja } = {}) {
  const D = [w, h, d], e = D.indexOf(Math.max(...D)), c = Math.min(q, Math.min(...D) * 0.3), pos = [], nor = [], uv = [], n = new THREE.Vector3(), t0 = Math.floor(rnd() * 4) / 4, v0 = rnd(), ton = rr(0.82, 1.12);
  const pt = (s, f) => [0, 1, 2].map((k) => s[k] * (D[k] / 2 - (k === f ? 0 : c)));
  const quad = (P, N) => { // P em ordem; corrige o sentido pela normal
    const [a, b, cc, dd] = P, v1 = new THREE.Vector3().subVectors(b, a), v2 = new THREE.Vector3().subVectors(cc, a), inv = v1.cross(v2).dot(N) < 0, o = inv ? [a, cc, b, a, dd, cc] : [a, b, cc, a, cc, dd];
    const lat = [0, 1, 2].filter((k) => k !== e).sort((x, y) => Math.abs(N.getComponent(x)) - Math.abs(N.getComponent(y)))[0], tp = Math.abs(N.getComponent(e)) > 0.8;
    for (const p of o) { pos.push(p.x, p.y, p.z); nor.push(N.x, N.y, N.z); const l = p.getComponent(lat), L = Math.min(D[lat], 1); uv.push(t0 + 0.02 + 0.21 * clamp(l / D[lat] + 0.5) * Math.max(0.35, Math.min(1, L * 3)), tp ? v0 + p.getComponent([0, 1, 2].find((k) => k !== e && k !== lat)) * 0.12 : v0 + p.getComponent(e) * 0.5); }
  };
  const V = (s, f) => new THREE.Vector3(...pt(s, f));
  for (let f = 0; f < 3; f++) for (const s of [-1, 1]) { const [a, b] = [0, 1, 2].filter((k) => k !== f), m = (x, y) => { const r = [0, 0, 0]; r[f] = s; r[a] = x; r[b] = y; return V(r, f); }; n.set(0, 0, 0).setComponent(f, s); quad([m(-1, -1), m(1, -1), m(1, 1), m(-1, 1)], n.clone()); }
  for (let f = 0; f < 3; f++) { const [a, b] = [0, 1, 2].filter((k) => k !== f); for (const s of [-1, 1]) for (const t of [-1, 1]) { const m = (z, k) => { const r = [0, 0, 0]; r[a] = s; r[b] = t; r[f] = z; return V(r, k); }; n.set(0, 0, 0).setComponent(a, s).setComponent(b, t).normalize(); quad([m(-1, a), m(1, a), m(1, b), m(-1, b)], n.clone()); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return pintar(g, cor, (x, y, z) => ton * (suja ? suja(x, y, z) : 1));
}
export const mover = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); return g.translate(x, y, z); };

// tubo ao longo de pontos, com largura e altura próprias em cada um
export function varrer(P, L, { lados = 8, seg, cor = '#ffffff', uv = [1, 0.5], tampa = true, f, quad = 2 } = {}) {
  const C = new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), S = seg || P.length * 3, pos = [], u = [], idx = [], T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), p = new THREE.Vector3(); let len = 0; const ant = new THREE.Vector3(); let R = null;
  const u0 = rnd(), v0 = rnd();
  for (let i = 0; i <= S; i++) { const t = i / S; C.getPoint(t, p); C.getTangent(t, T); if (i) len += p.distanceTo(ant); ant.copy(p); if (!R) { R = Math.abs(T.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); } B.crossVectors(T, R).normalize(); N.crossVectors(B, T).normalize(); R.copy(N);
    const x = t * (L.length - 1), k = Math.min(L.length - 2, Math.floor(x)), fr = x - k, a = lerp(L[k][0], L[k + 1][0], fr), b = lerp(L[k][1] ?? L[k][0], L[k + 1][1] ?? L[k + 1][0], fr);
    for (let j = 0; j <= lados; j++) { const an = j / lados * 6.28318, c = Math.cos(an), s = Math.sin(an), m = quad === 2 ? 1 : (Math.abs(c) ** quad + Math.abs(s) ** quad) ** (-1 / quad); pos.push(p.x + (B.x * c * a + N.x * s * b) * m, p.y + (B.y * c * a + N.y * s * b) * m, p.z + (B.z * c * a + N.z * s * b) * m); u.push(u0 + j / lados * uv[0], v0 + len * uv[1]); if (i < S && j < lados) { const q = i * (lados + 1) + j; idx.push(q, q + lados + 1, q + 1, q + 1, q + lados + 1, q + lados + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; for (let i = 0; i <= S; i++) { const a = i * (lados + 1), b = a + lados; const v = new THREE.Vector3().fromBufferAttribute(n, a).add(new THREE.Vector3().fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
  const l = [plano(g)]; if (tampa) for (const e of [0, S]) { const c = C.getPoint(e / S), t = C.getTangent(e / S).multiplyScalar(e ? 1 : -1), q = [], nn = [], uu = [], b = e * (lados + 1) * 3; for (let j = 0; j < lados; j++) { const A = pos.slice(b + j * 3, b + j * 3 + 3), D = pos.slice(b + j * 3 + 3, b + j * 3 + 6); q.push(...c.toArray(), ...(e ? [...D, ...A] : [...A, ...D])); /* a ponta olha para fora: do avesso, tora e viga pareciam ocas */ for (let k = 0; k < 3; k++) nn.push(...t.toArray()); uu.push(0.1, v0, 0.12, v0 + 0.05, 0.14, v0 + 0.02); } const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); h.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); h.setAttribute('uv', new THREE.Float32BufferAttribute(uu, 2)); l.push(h); }
  return pintar(mergeGeometries(l), cor, f);
}
export const tora = (r0, r1, len, o = {}) => varrer([[0, 0, 0], [rr(-0.02, 0.02) * len * 0.3, len / 2, rr(-0.02, 0.02) * len * 0.3], [0, len, 0]], [[r0], [(r0 + r1) / 2], [r1]], { lados: 9, seg: 3, uv: [1, 0.6], ...o });

// pedra: esfera cortada por planos e gasta por ruído
const BOLA = {};
export function rocha(det, semente, { cortes = 9, esc = [1, 1, 1] } = {}) {
  const g = (BOLA[det] ||= mergeVertices(new THREE.IcosahedronGeometry(1, det).deleteAttribute('uv').deleteAttribute('normal'))).clone(), p = g.attributes.position, v = new THREE.Vector3(), pl = Array.from({ length: cortes }, (_, i) => { const a = h3(semente, i, 1) * 6.28, y = h3(semente, i, 2) * 1.7 - 0.7, r = Math.sqrt(Math.max(0, 1 - y * y)); return [new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).normalize(), 0.62 + h3(semente, i, 3) * 0.28]; });
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const s = semente * 9; v.multiplyScalar(0.86 + 0.34 * n3(v.x * 1.4 + s, v.y * 1.4, v.z * 1.4)); for (const [n, d] of pl) { const k = v.dot(n) - d; if (k > 0) v.addScaledVector(n, -k * 0.92); } v.multiplyScalar(1 + (n3(v.x * 4 + s, v.y * 4, v.z * 4) - 0.5) * 0.12 + (n3(v.x * 9, v.y * 9 + s, v.z * 9) - 0.5) * 0.05); p.setXYZ(i, v.x * esc[0], v.y * esc[1], v.z * esc[2]); }
  g.computeVertexNormals(); return pintar(plano(g), '#ffffff', (x, y) => 0.6 + 0.4 * clamp(y + 0.75));
}
// junta tudo por material: uma casa inteira vira poucas chamadas de desenho
export class Obra {
  constructor(cen) { this.cen = cen; this.p = new Map(); }
  por(mat, ...g) { const l = this.p.get(mat) || []; l.push(...g.flat()); this.p.set(mat, l); return this; }
  fim(op = {}) { const G = new THREE.Group(); for (const [m, l] of this.p) { const g = mergeGeometries(l.map((x) => { const y = plano(x); if (!y.attributes.uv) y.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(y.attributes.position.count * 2), 2)); return y; })), k = new THREE.Mesh(g, m === 'pedra' ? this.cen.pedra() : m === 'terra' ? this.cen.pedra(true) : this.cen.de(m, op[m])); k.castShadow = k.receiveShadow = k.fixo = true; G.add(k); } return G; } // fixo: pode ser juntado com os vizinhos (cenario/assentar.js)
}
