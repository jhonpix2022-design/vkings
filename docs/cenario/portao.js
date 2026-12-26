// Portão de paliçada: dois pares de esteios, passadiço coberto, folhas abertas e asas de estacas. A passagem segue o eixo Z e a frente é +Z.
import { Obra, viga, mover, tora, varrer, rocha, rr } from './formas.js';
import { telhado } from './cidade.js'; import { dragao, escudo, CORES } from './obras.js';
const PI = Math.PI, ESCURA = '#a39787', CLARA = '#dccdb8';
export function portao(cen, alt, { vao = 3, grande = true, n = 0, asa = [2.6, 2.6] } = {}) {
  const o = new Obra(cen), H = grande ? 4.6 : 3.9, circ = [], y0 = Math.max(alt(0, 0), alt(-vao, 0), alt(vao, 0));
  const poste = (x, z, r, h) => { const y = alt(x, z); o.por('casca', tora(r, r * 0.9, y0 + h - y + 0.6, { lados: 11, seg: 3 }).translate(x, y - 0.6, z)); for (let k = 0; k < 5; k++) { const a = k * 1.26 + x; o.por('pedra', rocha(1, k * 5 + x * 3 + z).scale(0.24, 0.17, 0.2).translate(x + Math.sin(a) * r * 1.35, y + 0.04, z + Math.cos(a) * r * 1.35)); } };
  for (const s of [-1, 1]) { for (const z of grande ? [-0.95, 0.95] : [0]) { poste(s * vao, z, grande ? 0.25 : 0.21, grande ? H + 2.1 : H + 0.35); circ.push([s * vao, z, 0.34]); }
    // folha aberta para dentro, de tábuas com travessas de ferro
    const L = new Obra(cen), w = vao - 0.25, h = H - 0.75; for (let x = 0.16; x < w; x += 0.3) L.por('tabua', mover(viga(0.29, h + rr(-0.05, 0.05), 0.09, { cor: rr(0, 1) < 0.3 ? '#8b7a67' : ESCURA }), x, h / 2 + 0.12, 0)); for (const y of [0.6, h * 0.55, h - 0.3]) { L.por('tabua', mover(viga(w, 0.2, 0.07, { cor: CLARA }), w / 2, y, 0.08)); L.por('ferro', mover(viga(w * 0.92, 0.08, 0.03), w / 2, y, -0.06)); }
    const zF = grande ? -0.95 : -0.1, ab = -1.42; for (const [m, l] of L.p) for (const g of l) o.por(m, (s > 0 ? g.rotateY(PI + 1.42) : g.rotateY(-ab)).translate(s * (vao - 0.12), alt(s * vao, zF - 1.4), zF - 0.15)); for (let k = 0.5; k < w; k += 0.8) circ.push([s * (vao + 0.02), zF - 0.2 - k, 0.32]);
    // asa de estacas até encontrar a paliçada
    for (let k = 0; k < asa[s > 0 ? 1 : 0]; k += 0.37) { const x = s * (vao + 0.42 + k), z = rr(-0.05, 0.05), y = alt(x, z), t = rr(2.6, 3.1), r = rr(0.17, 0.2); o.por('casca', tora(r, r * 0.9, t, { lados: 8, seg: 2, tampa: false }).translate(x, y - 0.4, z)); o.por('tabua', varrer([[0, 0, 0], [0, 0.3, 0], [0, 0.52, 0]], [[r * 0.9], [r * 0.45], [0.015]], { lados: 7, seg: 3, cor: '#cfa878', uv: [0.23, 0.6], tampa: false }).translate(x, y - 0.4 + t, z)); circ.push([x, z, 0.3]); }
  }
  const trave = (y, z, m, r) => o.por('casca', mover(tora(r, r, vao * 2 + m * 2, { lados: 10, seg: 2 }).rotateZ(-PI / 2), -vao - m, y, z)), T = new Obra(cen);
  if (grande) {
    for (const z of [-0.95, 0.95]) { trave(y0 + H - 0.2, z, 0.75, 0.2); for (const s of [-1, 1]) o.por('tabua', varrer([[s * vao, y0 + H - 1.5, z], [s * (vao - 0.5), y0 + H - 0.75, z], [s * (vao - 1.25), y0 + H - 0.3, z]], [[0.11], [0.12], [0.11]], { cor: CLARA, lados: 7, seg: 8, uv: [0.23, 0.5] })); }
    for (let x = -vao - 0.45; x < vao + 0.5; x += 0.33) o.por('tabua', mover(viga(0.32, 0.08, 2.5, { cor: rr(0, 1) < 0.3 ? '#8b7a67' : ESCURA }), x, y0 + H + 0.05, 0)); // passadiço
    for (const z of [-1.15, 1.15]) { for (let x = -vao - 0.3; x < vao + 0.4; x += 0.31) o.por('tabua', mover(viga(0.29, 1.02 + rr(-0.05, 0.05), 0.07, { cor: rr(0, 1) < 0.35 ? '#8b7a67' : ESCURA }), x, y0 + H + 0.58, z)); o.por('tabua', mover(viga(vao * 2 + 1, 0.12, 0.14, { cor: CLARA }), 0, y0 + H + 1.12, z)); }
    for (let k = 0; k < 4; k++) escudo(o, (k - 1.5) * vao * 0.52, y0 + H + 0.62, 1.24, 0.42, CORES[(k + n) % 4]);
    telhado(T, n % 2 ? 'telha' : 'palha', { w: vao + 0.55, d: 1.45, h0: H + 2.05, h1: H + 3.5, y: y0, dragoes: false, cor: '#8f7d6b' }); for (const s of [-1, 1]) { const g = dragao(1); for (const q of [].concat(g)) T.por('tabua', (s < 0 ? q.rotateY(PI) : q).scale(0.85, 0.85, 0.85).translate(s * (vao + 0.7), y0 + H + 3.35, 0)); }
  } else { trave(y0 + H - 0.1, 0, 0.6, 0.19); trave(y0 + H - 0.62, 0, 0.25, 0.12); for (let k = 0; k < 2; k++) escudo(o, (k - 0.5) * 1.5, y0 + H - 0.34, 0.24, 0.36, CORES[(k + n) % 4]); for (const s of [-1, 1]) for (const q of [].concat(dragao(1))) o.por('tabua', (s < 0 ? q.rotateY(PI) : q).scale(0.6, 0.6, 0.6).translate(s * (vao + 0.45), y0 + H - 0.05, 0)); }
  for (const [m, l] of T.p) for (const g of l) o.por(m, g); const topo = y0 + H, g = o.fim(); g.traverse((q) => { if (q.isMesh) q.castShadow = q.receiveShadow = true; }); return { g, circ, topo, y0 };
}
