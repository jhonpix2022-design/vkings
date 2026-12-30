// O mapa da tecla M: o mar com os cinco reinos e, ao lado (ou embaixo, com o celular em pé), a ilha onde você está vista de perto, com trilhas e casas.
// O desenho sai no tamanho certo da tela, e o tamanho das letras acompanha: no celular dá para ler igual ao computador.
import * as THREE from 'three';
import { ILHAS, SIZE, HALF, N, CELL, soloAt, boxes, clamp } from '../world.js';
const SERIFA = '"Grenze Gotisch",serif', LISA = '"Alegreya Sans",system-ui,sans-serif', V1 = N + 1, num = THREE.DataUtils.fromHalfFloat;
const COR = { hrafnvik: [128, 124, 74], skogar: [84, 112, 62], vetrheim: [222, 226, 226], eldmark: [128, 84, 66], galdrheim: [122, 116, 122] }, PISO = { vetrheim: [142, 128, 112], hrafnvik: [186, 160, 112], skogar: [176, 150, 104], eldmark: [186, 146, 112], galdrheim: [180, 166, 146] };
const MAR = { w: 1300, h: 900, x0: -1300, z0: -1330, m: 2600 / 1300 }, bases = new Map(), perto = (p) => ILHAS.reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a));
const pisado = (I, x, z) => { const i = Math.round((x - I.x + HALF) / CELL), j = Math.round((z - I.z + HALF) / CELL); return i < 0 || j < 0 || i > N || j > N ? 0 : num(I.tex[(j * V1 + i) * 4 + 1]); };

function pergaminho(id, w, h, x0, z0, m, I) { // relevo pintado; I: ilha de perto, com o chão pisado
  if (bases.has(id)) return bases.get(id); const b = document.createElement('canvas'); b.width = w; b.height = h; const g = b.getContext('2d'), im = g.createImageData(w, h), d = m * 1; // d: passo da sombra do relevo
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + i * m, z = z0 + j * m, y = soloAt(x, z), p = (j * w + i) * 4, gr = (Math.sin(i * 0.7 + j * 1.3) * Math.cos(i * 0.13 - j * 0.21) + Math.sin(i * 0.031) + Math.cos(j * 0.027)) * 3; let r = 168, v = 172, a = 150;
    if (y > 0.2) { const Q = I || perto({ x, z }), C = COR[Q.id], l = 1 - (soloAt(x + d, z + d) - y) / d * 0.32; r = C[0] * l; v = C[1] * l; a = C[2] * l; if (I) { const k = clamp((pisado(I, x, z) - 0.28) * 2.6), T = PISO[I.id]; r += (T[0] * (0.7 + l * 0.3) - r) * k; v += (T[1] * (0.7 + l * 0.3) - v) * k; a += (T[2] * (0.7 + l * 0.3) - a) * k; } }
    else if (y > -3.2) { r = 172; v = 150; a = 112; } else if ((j + Math.round(Math.sin(i * 0.06) * 3)) % 14 === 0 && (i * 7 + j) % 60 < 22) { r -= 22; v -= 20; a -= 18; }
    im.data[p] = r + gr; im.data[p + 1] = v + gr; im.data[p + 2] = a + gr; im.data[p + 3] = 255;
  }
  g.putImageData(im, 0, 0); if (I) { g.fillStyle = '#4a3320'; g.strokeStyle = '#2b1a0cb0'; for (const q of boxes) { if (Math.abs(q.x - I.x) > HALF || Math.abs(q.z - I.z) > HALF || q.w < 1.6 || q.d < 1.6 || q.w > 14) continue; g.save(); g.translate((q.x - x0) / m, (q.z - z0) / m); g.rotate(-q.a); g.fillRect(-q.w / m, -q.d / m, q.w * 2 / m, q.d * 2 / m); g.strokeRect(-q.w / m, -q.d / m, q.w * 2 / m, q.d * 2 / m); g.restore(); } }
  const gd = g.createRadialGradient(w / 2, h / 2, h * 0.4, w / 2, h / 2, Math.max(w, h) * 0.62); gd.addColorStop(0, '#0000'); gd.addColorStop(1, '#2a180aaa'); g.fillStyle = gd; g.fillRect(0, 0, w, h);
  bases.set(id, b); return b;
}

export function desenharMapa(M, cv) {
  const { G } = M, lw = innerWidth * 0.94, lh = innerHeight - 64, pe = innerHeight > innerWidth, dpr = Math.min(3, devicePixelRatio || 1), v = 10; // v: vão entre os dois quadros
  const a = pe ? Math.min(lw, (lh - v) / (900 / 1300 + 1)) : Math.min(lh, (lw - v) / (1300 / 900 + 1)), qm = pe ? { x: 0, y: 0, w: a, h: a * 900 / 1300 } : { x: 0, y: 0, w: a * 1300 / 900, h: a }, qi = pe ? { x: 0, y: qm.h + v, w: a, h: a } : { x: qm.w + v, y: 0, w: a, h: a }, tw = Math.max(qm.w, qi.x + qi.w), th = Math.max(qm.h, qi.y + qi.h);
  cv.width = Math.round(tw * dpr); cv.height = Math.round(th * dpr); cv.style.width = tw + 'px'; cv.style.height = th + 'px'; const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.imageSmoothingQuality = 'high';
  const pl = G.pl.pos, I = perto(pl), B = M.bolsa;
  const quadro = (q, base, x0, z0, larg, deperto) => { // larg: metros de um lado ao outro
    const k = q.w / larg, X = (x) => q.x + (x - x0) * k, Z = (z) => q.y + (z - z0) * k, cheio = [], letras = [], gr = q.w > 560 || deperto; c.save(); c.beginPath(); c.rect(q.x, q.y, q.w, q.h); c.clip(); c.drawImage(base, q.x, q.y, q.w, q.h);
    const bate = (r) => cheio.some((o) => r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1]), tam = (n) => Math.round(clamp(q.w * n, 13, 21));
    const txt = (t, x, y, f, cor = '#2b1a0c') => { c.font = f; c.lineWidth = 4; c.strokeStyle = '#e2d2aee6'; c.strokeText(t, x, y); c.fillStyle = cor; c.fillText(t, x, y); };
    const ponto = (x, z, cor, t, s = 7, forte) => { const px = X(x), py = Z(z); if (px < q.x || py < q.y || px > q.x + q.w || py > q.y + q.h) return; const e = Math.max(3, s * (deperto ? 0.95 : q.w > 560 ? 0.75 : 0.55)); c.save(); c.translate(px, py); c.rotate(Math.PI / 4); c.fillStyle = cor; c.strokeStyle = '#1c1206'; c.lineWidth = 1.8; c.fillRect(-e, -e, e * 2, e * 2); c.strokeRect(-e, -e, e * 2, e * 2); c.restore(); cheio.push([px - e * 1.3, py - e * 1.3, px + e * 1.3, py + e * 1.3]); if (t && (gr || forte)) letras.push({ t, x: px, y: py, e, cor: forte ? cor : undefined, forte }); };
    if (!deperto) for (const i of ILHAS) { const n = Math.round(clamp(q.w * 0.036, 17, 34)), x = X(i.x), y = Math.max(q.y + n * (gr ? 1.15 : 0.7), Z(i.z) - Math.max(104 * k * 2, n * 0.9) - (gr ? 8 : 0)); txt(i.nome, x, y - (gr ? n * 0.42 : 0), `700 ${n}px ${SERIFA}`); if (gr) txt(i.lema, x, y + n * 0.42, `500 ${Math.round(clamp(q.w * 0.0155, 13, 18))}px ${LISA}`); const mw = Math.max(60, n * i.nome.length * 0.42); cheio.push([x - mw / 2, y - n, x + mw / 2, y + n * 0.8]); }
    for (const q of G.chefes.marcas()) ponto(q.x, q.z, q.morto ? '#5a4a38' : '#8a1c12', q.morto ? `${q.nome} (vazio)` : q.nome, 5);
    for (const r of G.reinos) { ponto(r.porto.fim.x, r.porto.fim.z, '#e2a93b', 'Porto'); for (const q of r.camps || []) ponto(q.x, q.z, '#8a4b22', '', 4); } if (!G.save.won) for (const f of G.world.pyres) if (!f.lit) ponto(f.x, f.z, '#4aa3d8', deperto ? 'Fogueira rúnica' : '', 5);
    { const q = G.bandidos?.b.alvo; if (q) ponto(q.x, q.z, '#b3261e', 'Procurado', 7, true); } if (B.missao) ponto(B.missao.x, B.missao.z, '#b3261e', 'Missão', 7, true); if (!G.frota.bordo && G.frota.temNavio()) { const n = G.frota.navio; ponto(n.x, n.z, '#8f2418', n.S?.nome || 'Seu navio', 5); }
    ponto(G.lugarBar.x, G.lugarBar.z, '#2f5f73', G.lugarBar.nome, 5); G.montaria.noMapa(ponto); G.campo.noMapa(ponto); G.mortos.noMapa(ponto); { const forte = (x, z, cor, t, s) => ponto(x, z, cor, t, s, true); G.historia.noMapa(forte); G.cerco.noMapa(forte); } G.construcao.noMapa(ponto); G.juntos?.noMapa(ponto);
    const f = deperto ? tam(0.034) : tam(0.0175), vistos = new Set(); letras.sort((m, n) => !!n.forte - !!m.forte); // cada nome procura um lugar livre em volta do seu ponto; os importantes escolhem primeiro
    for (const l of letras) { const ch = l.t + Math.round(l.x / 40) + Math.round(l.y / 40); if (vistos.has(ch)) continue; vistos.add(ch); c.font = `700 ${f}px ${LISA}`; const w = c.measureText(l.t).width / 2 + 3, h = f * 0.56, d = l.e * 1.4 + h, lugar = [[0, d], [0, -d], [l.e * 1.6 + w, 0], [-l.e * 1.6 - w, 0], [w * 0.8, d], [-w * 0.8, d], [w * 0.8, -d], [-w * 0.8, -d], [0, d + h * 2], [0, -d - h * 2]].map(([x, y]) => [clamp(l.x + x, q.x + w, q.x + q.w - w), clamp(l.y + y, q.y + h, q.y + q.h - h)]).find(([x, y]) => !bate([x - w, y - h, x + w, y + h])); if (!lugar) { if (!l.forte) continue; } const [x, y] = lugar || [l.x, l.y + d]; cheio.push([x - w, y - h, x + w, y + h]); txt(l.t, x, y, `700 ${f}px ${LISA}`, l.cor); }
    if (deperto) { const n = Math.round(clamp(q.w * 0.07, 24, 44)); txt(I.nome, q.x + q.w / 2, q.y + n * 0.75, `700 ${n}px ${SERIFA}`); }
    const px = X(pl.x), py = Z(pl.z), s = deperto ? 1 : q.w > 560 ? 0.75 : 0.62; c.translate(clamp(px, q.x + 10, q.x + q.w - 10), clamp(py, q.y + 10, q.y + q.h - 10)); c.rotate(Math.PI - (G.frota.bordo ? G.frota.bordo.yaw : G.pl.yaw)); c.scale(s, s); c.fillStyle = '#b3261e'; c.strokeStyle = '#fff3da'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -17); c.lineTo(11, 13); c.lineTo(0, 7); c.lineTo(-11, 13); c.closePath(); c.fill(); c.stroke(); c.restore();
  };
  quadro(qm, pergaminho('mar', MAR.w, MAR.h, MAR.x0, MAR.z0, MAR.m), MAR.x0, MAR.z0, 2600); const L = SIZE * 0.98; bases.delete('ilha'); quadro(qi, pergaminho('ilha', 720, 720, I.x - L / 2, I.z - L / 2, L / 720, I), I.x - L / 2, I.z - L / 2, L, true);
}
