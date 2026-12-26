// Ergue os reinos: vilas com salão e trono, píeres, a floresta densa de Skógarheim, o gelo de Vetrheim e o vulcão de Eldmark.
import * as THREE from 'three';
import { ILHAS, semear, rnd, clamp, lerp, smooth, soloAt, heightAt, dirtAt, slopeAt, addCircle, boxes, sombra, plataforma, gaivotas, U, NOISE, SITES } from '../world.js';
import { Floresta, samambaia, moita, folha } from '../cenario/plantas.js';
import * as obras from '../cenario/obras.js'; import * as of from '../cenario/oficios.js';
import { Obra, tora, mover, rr } from '../cenario/formas.js';
import { urbanizar, RAIO } from './urbe.js'; import { erguerBurgo } from './burgo.js';

const PLANTIO = {
  skogar: { arv: 3300, pedras: 260, dens: 4.6, betula: 0.3, chao: 2600, alto: 40, esc: [0.85, 1.6], longe: [15, 44] },
  galdrheim: { arv: 1250, pedras: 300, dens: 7, betula: 0.55, chao: 900, alto: 34, esc: [0.8, 1.5], longe: [15, 46] },
  vetrheim: { arv: 760, pedras: 380, dens: 10, betula: 0, chao: 0, alto: 34, esc: [0.7, 1.35], neve: true, longe: [18, 52] },
  eldmark: { arv: 300, pedras: 560, dens: 16, betula: 0.92, chao: 260, alto: 17, esc: [0.6, 1.1], seco: true, longe: [18, 52] },
};
function plantar(I, grupo, cen, base) {
  const P = PLANTIO[I.id], T = [], S = [], C = [], M = [], g = new Map(), ch = (x, z) => Math.floor(x / 4) * 4096 + Math.floor(z / 4), planos = [I.vila, ...I.planos, ...(I.covil ? [I.covil] : [])], v = I.vulcao;
  const longe = (x, z, m) => planos.every((q) => Math.hypot(x - q.x, z - q.z) > q.r + m), vago = (x, z, q) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const t of g.get(ch(x + i * 4, z + j * 4)) || []) if ((t.x - x) ** 2 + (t.z - z) ** 2 < q) return false; return true; }, guarda = (t) => { const k = ch(t.x, t.z); (g.get(k) || g.set(k, []).get(k)).push(t); };
  for (let i = 0; i < P.arv * 7 && T.length < P.arv; i++) {
    const x = rr(-205, 205), z = rr(-205, 205), X = x + I.x, Z = z + I.z, h = soloAt(X, Z); if (h < 2.5 || h > P.alto || slopeAt(X, Z) > 0.8 || dirtAt(X, Z) > 0.08 || (I.alto && z > 60 && Math.abs(x) < 9 + (z - 60) * 0.12) || !longe(x, z, 1.5) || !vago(x, z, P.dens)) continue; if (v && Math.hypot(x - v.x, z - v.z) < v.r * 0.75) continue;
    const mancha = Math.sin(x * 0.05 + 2) * Math.cos(z * 0.043) * 0.5 + 0.5, betula = rnd() < P.betula * (P.seco ? 1 : mancha * 1.9), s = rr(...P.esc), t = { x: X, z: Z, s, kind: betula ? 2 : rnd() < 0.45 ? 0 : 1 }; if (P.neve) { t.tint = [rr(0.9, 1.2), rr(0.9, 1.2), rr(0.9, 1.2)]; } else if (P.seco) t.tint = betula ? [rr(0.7, 1.1), rr(0.3, 0.5), rr(0.25, 0.45)] : [rr(0.7, 1), rr(0.5, 0.7), rr(0.4, 0.6)]; else t.tint = betula ? [rr(0.6, 1.1), rr(0.85, 1.15), rr(0.5, 0.9)] : [rr(0.7, 1.15), rr(0.85, 1.25), rr(0.75, 1.05)];
    T.push(t); guarda({ x, z }); addCircle(X, Z, betula ? 0.25 : 0.32 + s * 0.08);
  }
  for (let i = 0; i < P.pedras; i++) { const x = rr(-212, 212), z = rr(-212, 212), X = x + I.x, Z = z + I.z, h = soloAt(X, Z); if (h < -2 || dirtAt(X, Z) > 0.1 || !longe(x, z, 0) || !vago(x, z, 2)) continue; const s = rnd() < 0.2 ? rr(1.4, 3.4) : rr(0.25, 1), c = rr(0.75, 1.1) * (P.seco ? 0.55 : 1); S.push({ kind: 3, x: X, z: Z, s, tint: P.neve ? [c * 1.25, c * 1.3, c * 1.4] : [c, c, c] }); if (s > 0.6) addCircle(X, Z, s * 0.92); }
  for (let i = 0; i < P.chao * 3 && C.length + M.length < P.chao; i++) { const x = rr(-190, 190), z = rr(-190, 190), X = x + I.x, Z = z + I.z, h = soloAt(X, Z); if (h < 2.6 || h > 26 || slopeAt(X, Z) > 0.7 || dirtAt(X, Z) > 0.12 || !longe(x, z, -1) || !vago(x, z, 0.5)) continue; (rnd() < 0.7 && !P.seco ? C : M).push({ x: X, z: Z, s: rr(0.8, 1.7), tint: P.seco ? [1, 0.5, 0.35] : [rr(0.8, 1.2), rr(1.2, 1.7), rr(0.6, 0.9)] }); }
  for (const t of T) sombra(t.x, t.z, (t.kind === 2 ? 2.8 : 3.7) * t.s, t.kind === 2 ? 0.4 : I.id === 'skogar' ? 0.6 : 0.78); for (const t of S) if (t.s > 0.6) sombra(t.x, t.z, t.s * 1.5, 0.5);
  const mais = []; if (C.length) mais.push({ lista: C, geos: [samambaia()], mats: [base.mats[2]], some: 40 }); if (M.length) mais.push({ lista: M, geos: [moita()], mats: [base.mats[3]], some: 46 });
  if (I.id === 'skogar') { // troncos tombados, com musgo e galhos partidos
    const G = [0, 1].map(() => { const o = new Obra(cen), L = rr(5, 8); o.por('casca', mover(tora(0.34, 0.2, L, { lados: 12, seg: 6 }).rotateZ(Math.PI / 2 - 0.05), L / 2, 0.22, 0)); for (let k = 0; k < 4; k++) o.por('casca', mover(tora(0.06, 0.02, rr(0.6, 1.3), { lados: 6 }), rr(-L / 2, L / 2) * 0.8, 0.3, 0, rr(-1, 1), 0, rr(-0.6, 0.6))); return o.fim(); });
    for (let k = 0, n = 0; k < 400 && n < 34; k++) { const x = I.x + rr(-170, 170), z = I.z + rr(-170, 170), h = soloAt(x, z); if (h < 3 || slopeAt(x, z) > 0.3 || dirtAt(x, z) > 0.05 || !longe(x - I.x, z - I.z, 4)) continue; const t = G[n++ % 2].clone(), a = rnd() * 6.28; t.position.set(x, h, z); t.rotation.set(0, a, 0); grupo.add(t); boxes.push({ x, z, a, w: 2.6, d: 0.3, baixo: 0.6 }); sombra(x, z, 2, 0.4); }
  }
  return new Floresta(grupo, cen, T, S, soloAt, { base, longe: P.longe, mais });
}

// píer: rampa da praia até a água funda; devolve onde os barcos ficam amarrados
export function porto(I, grupo, cen, lado = 0) {
  const [dx, dz] = I.saida, px = -dz, pz = dx, X0 = I.x + I.vila.x + px * lado, Z0 = I.z + I.vila.z + pz * lado; let s = 34; while (soloAt(X0 + dx * s, Z0 + dz * s) > 0.75 && s < (I.cais || 130)) s += 0.5; let f = s; while (soloAt(X0 + dx * f, Z0 + dz * f) > -2.6 && f < s + 40) f += 0.5;
  const w = Math.min(17, (f - s + 9) / 2), m = s - 4 + w, x = X0 + dx * m, z = Z0 + dz * m, a = Math.atan2(-dz, dx), ini = soloAt(X0 + dx * (s - 4), Z0 + dz * (s - 4)), alt = (u) => lerp(ini + 0.02, 1.25, smooth(-w, -w + 6, u)), d = 1.7, o = obras.pier(cen, w, d, alt, (u, v) => soloAt(x + dx * u + px * v, z + dz * u + pz * v));
  o.position.set(x, 0, z); o.rotation.y = a; grupo.add(o); plataforma(x, z, a, w, d, alt); const em = (u, v) => ({ x: x + dx * u + px * v, z: z + dz * u + pz * v });
  for (const [u, v, n, t] of [[-w + 2, 2.6, 'barrel', 1], [-w + 1, -2.6, 'crate_A_big', 1], [w - 1, -1.1, 'crate_A_big', 0.7]]) { const p = em(u, v), k = obras.objeto(cen, n, t); k.position.set(p.x, heightAt(p.x, p.z), p.z); k.rotation.y = rnd() * 6; grupo.add(k); addCircle(p.x, p.z, t * 0.5); }
  const L = em(w - 0.6, 1.3), l = obras.tocha(cen); l.position.set(L.x, 1.2, L.z); grupo.add(l);
  return { ilha: I, x, z, a, w, d, dir: [dx, dz], lado: [px, pz], em, tocha: { x: L.x, z: L.z, y: 3.9, torch: true, lit: true }, fim: em(w, 0), chegada: em(w - 3, 0), entrada: em(-w + 1, 0), vagas: { navio: { ...em(w - 5, 4.1), yaw: Math.atan2(dx, dz) }, bote: { ...em(w - 3.6, -2.95), yaw: Math.atan2(dx, dz) } } };
}

function lava(I, grupo) {
  const v = I.vulcao, m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec3 vW;uniform float uTime,uFogD;uniform vec3 uHor;${NOISE}void main(){vec2 p=vW.xz*.22;float a=fb(p+fb(p*1.7+uTime*.05)*1.6-uTime*.03),b=vn(p*3.+uTime*.1);float q=smoothstep(.62,.36,abs(a-.48)*2.4+b*.18);vec3 c=mix(vec3(.05,.015,.012),vec3(3.6,.75,.06),q*q);c+=vec3(4.,2.,.5)*pow(q,9.);float d=length(vW-cameraPosition),f=1.-exp(-uFogD*uFogD*d*d);gl_FragColor=vec4(mix(c,uHor,f*.8),1.);}` });
  const o = new THREE.Mesh(new THREE.CircleGeometry(v.cratera * 1.5, 40), m); o.rotation.x = -Math.PI / 2; o.position.set(I.x + v.x, 36.5, I.z + v.z); grupo.add(o);
  for (const [a0, r1, w0] of [[2.6, 78, 2.6], [4.3, 66, 1.9], [0.5, 72, 2.2], [3.5, 58, 1.5]]) { // rios de lava descendo a encosta
    const P = [], ix = [], n = 90, X0 = I.x + v.x, Z0 = I.z + v.z; let a = a0; for (let i = 0; i <= n; i++) { const r = lerp(v.cratera * 0.75, r1, i / n); a = a0 + Math.sin(r * 0.11 + a0 * 3) * 0.13 + Math.sin(r * 0.31) * 0.035; const w = w0 * (1 - 0.65 * (i / n) ** 3) * (i > n - 4 ? (n - i) / 4 : 1) + 0.02, x = X0 + Math.cos(a) * r, z = Z0 + Math.sin(a) * r, tx = -Math.sin(a), tz = Math.cos(a); for (let k = 0; k < 4; k++) { const s = (k / 3 * 2 - 1) * w, X = x + tx * s, Z = z + tz * s; P.push(X, Math.max(soloAt(X, Z), soloAt(X + 0.7, Z), soloAt(X, Z + 0.7)) + 0.16, Z); if (i < n && k < 3) { const q = i * 4 + k; ix.push(q, q + 4, q + 1, q + 1, q + 4, q + 5); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); m.side = THREE.DoubleSide; grupo.add(new THREE.Mesh(g, m)); }
}

export function erguer(G, cen) { // chamado uma vez, na tela de carregamento
  const W = G.world, cena = G.scene, reinos = [];
  for (const I of ILHAS) {
    semear(5000 + I.x * 3 + I.z); const grupo = new THREE.Group(); cena.add(grupo); const R = { I, id: I.id, nome: I.nome, x: I.x, z: I.z, grupo }; reinos.push(R); if (I.id === 'hrafnvik') { R.porto = porto({ ...I, vila: { x: 21, z: 112 } }, grupo, cen); W.fires.push(R.porto.tocha);
      const Q = { x: 0, z: 112 }, P = R.porto.entrada, oc = [[20.5, 113, 7.4], [-19, 121, 6.6], [12.5, 91, 2.4], [9.6, 99.2, 2.6], [-6.4, 105.6, 1.6], [-8.3, 110, 1.8], [-12.5, 127, 2], [7, 104.5, 1.2], [8, 94, 1], [13.5, 118.5, 1.4], [-12.6, 115.7, 1.4], [10, 87, 1], [4.6, 121, 1.6], [-13.6, 109, 1.4], [4.6, 98.6, 1.4], [16.4, 110.6, 1.6], [-3.6, 126.5, 1.4], [-20, 100, 1]].map(([x, z, r]) => ({ x, z, r }));
      R.V = Q; R.cidade = urbanizar({ G, cen, grupo, V: Q, frente: Math.PI / 2, pal: Math.atan2(-25.5, -13.5), vias: [[0, 112, 0, 175], [0, 112, -55, 88], [0, 112, 50, 78], [0, 112, 6, 40], [3, 128, P.x, P.z]], ocup: oc, cor: '#2c2a33', casas: 8, tem: { banca: true } }); W.lugares.casas.push(...R.cidade.casas); continue; }
    const V = { x: I.x + I.vila.x, z: I.z + I.vila.z }, [dx, dz] = I.saida, px = -dz, pz = dx, A = Math.atan2(-dz, dx), em = (u, v) => ({ x: V.x + dx * u + px * v, z: V.z + dz * u + pz * v }), poe = (o, x, z, ry = 0, dy = 0) => { o.position.set(x, soloAt(x, z) + dy, z); o.rotation.y = ry; grupo.add(o); return o; }, prop = (n, u, v, t, ry = rnd() * 6, r = t * 0.5) => { const p = em(u, v); poe(obras.objeto(cen, n, ['barrel', 'crate_A_big', 'resource_lumber'].includes(n) ? t : 1), p.x, p.z, ry); addCircle(p.x, p.z, r); return p; };
    const fogo = (x, z, big) => { poe(obras.fogueira(cen, big), x, z); addCircle(x, z, big ? 1.6 : 1.05); const f = { x, z, y: soloAt(x, z), big, lit: true }; W.fires.push(f); return f; };
    R.V = V; R.em = em; R.A = A; fogo(V.x, V.z, false); R.porto = porto(I, grupo, cen); W.fires.push(R.porto.tocha);
    { const f = Math.atan2(dz, dx), q0 = R.porto.entrada, vias = [[V.x, V.z, q0.x, q0.z], ...I.caminhos.filter(([k]) => !k).map(([, k]) => { const q = I.planos[k - 1], d = Math.hypot(q.x - I.vila.x, q.z - I.vila.z); return [V.x, V.z, V.x + (q.x - I.vila.x) / d * 75, V.z + (q.z - I.vila.z) / d * 75]; })], cs = em(-2.5, 12.5), lv = em(13.5, 12);
      const ocup = [{ ...cs, r: 1.8 }, { ...lv, r: 1.6 }, { ...em(12, 4.5), r: 1.5 }]; R.cidade = I.id === 'galdrheim' ? erguerBurgo({ G, cen, grupo, V, dir: I.saida, cor: I.cor }) : urbanizar({ G, cen, grupo, V, frente: f, pal: f + Math.PI + (I.id === 'skogar' ? -0.32 : 0), vias, ocup, cor: I.cor }); R.casas = R.cidade.casas; R.trono = R.cidade.trono; R.banca = R.cidade.banca; poe(of.cepo(cen), cs.x, cs.z, 0.4); addCircle(cs.x, cs.z, 0.34); R.cepo = cs; R.lenha = lv; poe(obras.objeto(cen, 'resource_lumber', 1.2), lv.x, lv.z, 1); addCircle(lv.x, lv.z, 0.6); }
    const burgo = !!R.cidade.burgo; if (burgo) Object.assign(R, { sai: 61, guarda: 61, alcance: 82 }); for (const [u, v] of burgo ? [[69, -4], [69, 4]] : [[44, -3.6], [44, 3.6]]) { const p = em(u, v); poe(obras.tocha(cen), p.x, p.z); addCircle(p.x, p.z, 0.2); W.fires.push({ ...p, y: soloAt(p.x, p.z) + 2.7, torch: true, lit: true }); }
    R.bancos = []; for (const g of [50, 130, 230, 310]) { const a = g / 57.3, x = V.x + Math.cos(a) * 2.85, z = V.z + Math.sin(a) * 2.85, ry = Math.atan2(V.x - x, V.z - z); poe(of.banco(cen), x, z, ry); for (const e of [-0.62, -0.2, 0.2, 0.62]) addCircle(x + Math.cos(ry) * e, z - Math.sin(ry) * e, 0.22); for (const e of [-0.4, 0.4]) R.bancos.push({ x: x + Math.cos(ry) * e, z: z - Math.sin(ry) * e, yaw: ry }); }
    const pal = []; for (let a = 0, k = 0; !burgo && a < 6.283; a += 0.0083, k++) { const x = V.x + Math.cos(a) * RAIO + rr(-0.05, 0.05), z = V.z + Math.sin(a) * RAIO + rr(-0.05, 0.05), h = soloAt(x, z); if (h < 1.2 || dirtAt(x, z) > 0.1 || dirtAt(x + 1.4, z) > 0.2 || dirtAt(x - 1.4, z) > 0.2 || dirtAt(x, z + 1.4) > 0.2 || dirtAt(x, z - 1.4) > 0.2) continue; pal.push([x, h, z, rr(2.35, 2.95), rr(0.165, 0.2)]); if (k % 4 === 0) { addCircle(x, z, 0.75); sombra(x, z, 1.6, 0.35); } } if (pal.length) grupo.add(obras.palicada(cen, pal));
    // acampamentos nas clareiras: caçadores em Skógarheim, vigias nos outros
    R.camps = I.planos.map((q, i) => { const x = I.x + q.x, z = I.z + q.z; fogo(x, z, false); const L = []; for (let k = 0; k < 2; k++) { const a = 1 + k * 2.3 + i, X = x + Math.cos(a) * 6, Z = z + Math.sin(a) * 6; poe(obras.objeto(cen, 'tent', 1), X, Z, Math.atan2(x - X, z - Z)); addCircle(X, Z, 1.8); } for (let k = 0; k < 2; k++) { const a = 3.9 + k * 1.3 + i, X = x + Math.cos(a) * 2.7, Z = z + Math.sin(a) * 2.7, ry = Math.atan2(x - X, z - Z); poe(of.banco(cen), X, Z, ry); for (const e of [-0.5, 0, 0.5]) addCircle(X + Math.cos(ry) * e, Z - Math.sin(ry) * e, 0.22); for (const e of [-0.4, 0.4]) L.push({ x: X + Math.cos(ry) * e, z: Z - Math.sin(ry) * e, yaw: ry }); } { const X = x + Math.cos(i + 5.8) * 5, Z = z + Math.sin(i + 5.8) * 5; poe(of.varal(cen), X, Z, i); boxes.push({ x: X, z: Z, a: i, w: 1.4, d: 0.35 }); const Q = { x: x + Math.cos(i + 0.2) * 5, z: z + Math.sin(i + 0.2) * 5 }; poe(obras.objeto(cen, 'resource_lumber', 1), Q.x, Q.z, i); addCircle(Q.x, Q.z, 0.6); } return { x, z, bancos: L }; });
    if (I.vulcao) { lava(I, grupo); for (let k = 0; k < 4; k++) W.fumos.push({ x: I.x + I.vulcao.x + rr(-6, 6), z: I.z + I.vulcao.z + rr(-6, 6), y: 44, q: 0.75, v: 13, s: 5, a: 0.3, longe: 700, sobe: 4, cor: [0.12, 0.1, 0.1] }); W.fires.push({ x: I.x + I.vulcao.x, z: I.z + I.vulcao.z, y: 40, big: true, lit: true, lava: true }); }
    R.floresta = plantar(I, grupo, cen, W.floresta); R.gaivotas = gaivotas(0, R.porto.chegada.x, R.porto.chegada.z); grupo.add(R.gaivotas.o);
  }
  G.reinos = reinos; const quadro = W.quadro; W.quadro = (p, f) => { quadro(p, f); for (const R of reinos) { const d = Math.hypot(p.x - R.x, p.z - R.z); R.grupo.visible = d < (R.id === 'hrafnvik' ? 760 : 760); if (R.grupo.visible) { R.cidade?.quadro(p); R.floresta?.quadro(p, f); if (d < 420) R.gaivotas?.quadro(G.time); } } };
  return reinos;
}
