// Os cinco reinos. Hrafnvik fica no centro do mapa (relevo em world.js); os outros quatro nascem daqui.
// Coordenadas internas de cada ilha: x para leste, z para o sul, em metros, com o centro da ilha em (0,0).
export const REINOS = [
  { id: 'skogar', nome: 'Skógarheim', lema: 'o reino da floresta', x: -960, z: 120, ruido: 31, morro: 9, covil: { x: -8, z: 0, r: 14 }, vila: { x: 104, z: 6, r: 47, f: 66, h: 4.6 }, saida: [1, 0], planos: [{ x: -8, z: -34, r: 13, h: 8 }, { x: -78, z: 62, r: 11, h: 9 }, { x: -62, z: -92, r: 11, h: 11 }],
    caminhos: [[0, 1], [1, 2], [1, 3]], picos: [[36, -122, 44, 58], [-128, -28, 36, 46]], neve: [38, 48], verde: [0.85, 1.05, 0.72, 34], tom: [1, 1, 1], cor: '#4f7a35' },
  { id: 'vetrheim', nome: 'Vetrheim', lema: 'o reino do gelo', x: 160, z: -1020, ruido: 77, morro: 13, covil: { x: -80, z: 64, r: 14 }, vila: { x: 0, z: 104, r: 47, f: 66, h: 5.2 }, saida: [0, 1], planos: [{ x: -66, z: 20, r: 12, h: 14 }, { x: 70, z: 34, r: 12, h: 13 }],
    caminhos: [[0, 1], [0, 2]], neve: [0.5, 3.2], verde: [1.3, 1.35, 1.4, 1.2], tom: [0.95, 1, 1.08], cor: '#a9c6de', picos: [[-40, -88, 58, 82], [58, -96, 44, 60], [108, -34, 30, 30]] },
  { id: 'galdrheim', nome: 'Galdrheim', lema: 'o reino das torres', x: -700, z: -700, ruido: 211, morro: 8, vila: { x: 0, z: 34, r: 90, f: 114, h: 5.6 }, alto: { z: -58, r: 27, f: 39, h: 2.6 }, saida: [0, 1], via: 140, cais: 175, planos: [{ x: 132, z: 97, r: 11, h: 6 }],
    caminhos: [[0, 1]], picos: [[-20, -140, 50, 74], [92, -108, 40, 56], [-118, -84, 40, 58], [-150, 10, 30, 30]], neve: [34, 44], verde: [0.95, 1.05, 0.85, 26], tom: [0.98, 1, 0.98], cor: '#4b356f' },
  { id: 'eldmark', nome: 'Eldmark', lema: 'o reino do fogo', x: 980, z: 180, ruido: 143, morro: 8, covil: { x: -8, z: 112, r: 14 }, vila: { x: -104, z: 14, r: 47, f: 66, h: 4.8 }, saida: [-1, 0], planos: [{ x: -34, z: 78, r: 12, h: 9 }, { x: -28, z: -84, r: 12, h: 10 }],
    caminhos: [[0, 1], [0, 2]], neve: [300, 310], verde: [1.0, 0.55, 0.28, 13], tom: [0.36, 0.25, 0.22], cor: '#b4552d', vulcao: { x: 46, z: -6, r: 92, h: 74, cratera: 17 } },
];
const suave = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mist = (a, b, t) => a + (b - a) * t;
export function relevo(R, noise, fbm) { // devolve altura e distância à estrada em cada ponto da ilha
  const S = [R.vila, ...R.planos], [sx, sz] = R.saida, V = R.vila, vias = [[V.x, V.z, V.x + sx * (R.via || 75), V.z + sz * (R.via || 75)], ...R.caminhos.map(([a, b]) => [S[a].x, S[a].z, S[b].x, S[b].z])], o = R.ruido;
  const via = (x, z) => { let m = 1e9; const tx = x + noise(x * 0.03 + o, z * 0.03) * 9, tz = z + noise(x * 0.03, z * 0.03 + o) * 9; vias.forEach(([ax, az, bx, bz], i) => { const px = i ? tx : x, pz = i ? tz : z, dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz))); m = Math.min(m, Math.hypot(px - ax - dx * t, pz - az - dz * t)); }); return m + noise(x * 0.12, z * 0.12) * 2; };
  return (x, z) => {
    const porto = suave(34, 12, Math.abs((x - V.x) * sz - (z - V.z) * sx)) * suave(0, 40, (x - V.x) * sx + (z - V.z) * sz); // enseada lisa na saída da vila
    const d = Math.hypot(x, z) + fbm(x * 0.013 + o, z * 0.013 + o * 0.3) * 40 * (1 - porto), terra = suave(207, 128, d); let h = mist(-8, 7, terra); const dentro = suave(0.55, 1, terra);
    h += (fbm(x * 0.017 + o, z * 0.017 + 40) * R.morro + 3) * dentro;
    const g = (cx, cz, s) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (s * s)), crista = 1 - Math.abs(fbm(x * 0.028 + o, z * 0.028, 5)) * 1.9; for (const [a, b, s, q] of R.picos || []) h += g(a, b, s) * q * (0.5 + 0.55 * crista) * dentro;
    if (R.vulcao) { const v = R.vulcao, r = Math.hypot(x - v.x, z - v.z), c = Math.max(0, 1 - r / v.r), a = Math.atan2(z - v.z, x - v.x); h += v.h * c ** 1.55 * (0.93 + 0.12 * noise(a * 5, r * 0.02)); if (r < v.cratera * 1.6) h = mist(h, 34, suave(v.cratera * 1.25, v.cratera * 0.55, r)); }
    h += fbm(x * 0.09, z * 0.09 + o, 3) * 0.8 * dentro; const rd = via(x, z); for (const s of S) h = mist(h, s.h, suave(s.f || s.r * 2, s.r * 0.9, Math.hypot(x - s.x, z - s.z))); if (R.alto) { const a = R.alto, t = Math.hypot(x - V.x + sx * -a.z, z - V.z + sz * -a.z); h += a.h * suave(a.f, a.r, t); } return { h, rd, S };
  };
}
