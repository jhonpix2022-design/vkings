// Noite habitada: a luz das tochas e fogueiras se espalha pelo chão, pelas paredes e pelas pessoas, e as casas têm janelas acesas.
// O alcance de cada fogo é somado uma vez só no mapa da ilha (canal alfa); o pós-processo lê um ponto por pixel, então cem tochas custam o mesmo que uma.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ILHAS, HALF, CELL, N, U, tune, soloAt } from '../world.js';
import { mover } from './formas.js'; import { simples, texturas, acender } from './burgo.js';
const V1 = N + 1, PI = Math.PI, half = THREE.DataUtils.toHalfFloat;

const c0 = (v) => (v + HALF) / CELL, lim = (v) => Math.min(N, Math.max(0, v)), soma = new Map(), vivos = new Map(); // soma: luz acumulada em cada ilha; vivos: o que cada fogo já pôs nela
const lote = (f) => { if (f.lava || f.nau) return null; const I = ILHAS.find((q) => Math.abs(f.x - q.x) <= HALF && Math.abs(f.z - q.z) <= HALF); if (!I) return null; const fraco = f.torch && f.s && f.s < 0.2; return { I, x: f.x - I.x, z: f.z - I.z, r: f.r || (f.big ? 17 : f.torch ? (fraco ? 6 : 10.5) : 12), q: f.q || (f.big ? 1.5 : fraco ? 0.55 : 1), k: 0 }; };
function carimbar(e, k) { // soma (ou tira, com k negativo) a luz de um fogo; devolve o trecho mexido
  let A = soma.get(e.I); if (!A) soma.set(e.I, A = new Float32Array(V1 * V1)); const { x, z, r } = e, i0 = lim(Math.ceil(c0(x - r))), i1 = lim(Math.floor(c0(x + r))), j0 = lim(Math.ceil(c0(z - r))), j1 = lim(Math.floor(c0(z + r))); e.k += k;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(i * CELL - HALF - x, j * CELL - HALF - z) / r; if (d < 1) A[j * V1 + i] += k * e.q * (1 - d * d) ** 2 / (1 + d * d * 5); } return [i0, i1, j0, j1];
}
const gravar = (I, [i0, i1, j0, j1]) => { const A = soma.get(I); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) I.tex[(j * V1 + i) * 4 + 3] = half(Math.min(1.15, Math.max(0, A[j * V1 + i]) * 0.9)); I.mapa.needsUpdate = true; };
export function banhar(fogos) { // fogos parados: { x, z, big, torch, s } ou { x, z, r, q } para as janelas
  soma.clear(); vivos.clear(); for (const f of fogos) { const e = lote(f); if (e) { carimbar(e, 1); if (!f.r) vivos.set(f, e); } } for (const I of soma.keys()) gravar(I, [0, N, 0, N]);
}
let vez = 0; function acompanhar(fogos) { // piras acesas, obras do jogador e casas em chamas também iluminam o chão; a luz cresce e some em meio segundo
  const t = performance.now(); if (t < vez) return; vez = t + 110; fogos = fogos(); const mexe = new Map(); let n = 0; const muda = (e, k) => { const c = carimbar(e, k), m = mexe.get(e.I); mexe.set(e.I, m ? [Math.min(m[0], c[0]), Math.max(m[1], c[1]), Math.min(m[2], c[2]), Math.max(m[3], c[3])] : c); };
  for (const f of fogos) { if (!f.lit || f.nau || f.lava) continue; let e = vivos.get(f); if (!e) { e = lote(f); if (!e) continue; vivos.set(f, e); } n++; e.v = vez; if (e.k < 0.99) muda(e, Math.min(0.25, 1 - e.k)); }
  if (n < vivos.size) for (const [f, e] of vivos) if (e.v !== vez) { muda(e, -Math.min(0.25, e.k)); if (e.k < 0.01) vivos.delete(f); } for (const [I, c] of mexe) gravar(I, c);
}
// trecho do pós-processo: c é a cor já desenhada, m o ponto no mundo. Multiplicar a cor mantém textura e sombra de contato
export const BANHO = `if(uNoite>.03){vec4 Lz=land(m.xz);if(Lz.a>.004){float hz=m.y-Lz.r-3.;float kz=Lz.a*smoothstep(.03,.8,uNoite)/(1.+max(hz,0.)*max(hz,0.)*.22)*(1.+.07*sin(uTime*9.+m.x*.6)+.05*sin(uTime*17.3+m.z*.8));
  c.rgb*=mix(vec3(1.),vec3(1.,.95,.8),min(kz*1.4,1.));float lz=dot(c.rgb,vec3(.3,.59,.11));vec3 az=mix(vec3(lz),c.rgb,.75)*vec3(1.2,1.,.7);c.rgb+=az*vec3(3.1,1.6,.62)*kz*(1.-smoothstep(.16,1.,lz));}}`;

// ---------- janelas ----------
function moldura() { // folhas abertas, peitoril e travessas, em volta de um vão de 1 por 1
  const b = (w, h, d, x, y, z, cor = '#6b5140', ry = 0) => mover(simples(w, h, d, { cor }), x, y, z, 0, ry); return mergeGeometries([b(0.13, 1.24, 0.13, -0.55, 0, 0.05), b(0.13, 1.24, 0.13, 0.55, 0, 0.05), b(1.4, 0.13, 0.17, 0, 0.58, 0.06), b(1.5, 0.12, 0.3, 0, -0.57, 0.11, '#8c6b50'), b(0.06, 1, 0.06, 0, 0, 0.05), b(1, 0.06, 0.06, 0, 0.08, 0.05), b(0.52, 1.02, 0.05, -0.86, 0, 0.1, '#7d5f44', 0.3), b(0.52, 1.02, 0.05, 0.86, 0, 0.1, '#7d5f44', -0.3)].map((g) => { for (const k in g.attributes) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g; }));
}
function vaos(L) { // onde ficam as janelas de uma casa de meio-comprimento L (ver casa() em obras.js): entre os esteios e nas empenas
  const l = []; for (const s of [-1, 1]) { let k = 0; for (let x = -L + 2.35; x < L - 1.2; x += 2.1, k++) if (k % 2 === (s > 0 ? 0 : 1)) l.push([x, 1.24, s * 3.05, s > 0 ? 0 : PI, 0.6, 0.62]); for (const z of [-1, 1]) l.push([s * (L - 0.31), 1.55, z * 1.92, s * PI / 2, 0.62, 0.74]); l.push([s * (L - 0.31), 3.62, 0, s * PI / 2, 0.5, 0.52]); } return l;
}
const palacio = () => { const l = []; for (const s of [-1, 1]) { for (let k = 0; k < 6; k += 1) l.push([-6.25 + k * 2.3, 2.3, s * 5.02, s > 0 ? 0 : PI, 0.72, 1.05]); for (const z of [-1, 1]) l.push([s * 10.42, 4.9, z * 3.0, s * PI / 2, 0.8, 1.15]); l.push([s * 10.42, 8.4, 0, s * PI / 2, 0.9, 1.2]); } return l; };
let vidro; function materialVidro(cen) {
  if (vidro) return vidro; texturas(cen); vidro = new THREE.MeshStandardMaterial({ map: cen.vidro.map, color: '#5a4a38', emissive: '#ff8a30', roughness: 0.3 }); // tripa esticada: turva de dia, dourada à noite
  return tune(vidro, 'janela', (s) => { s.uniforms.uNoiteJ = U.uNight; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vJ;varying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvJ=position.xy+.5;vL=vec3(0.);\n#ifdef USE_INSTANCING_COLOR\nvL=instanceColor;\n#endif').replace('#include <color_vertex>', '');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vJ;varying vec3 vL;uniform float uNoiteJ,uTime;').replace('#include <color_fragment>', '').replace('#include <emissivemap_fragment>', 'float fJ=1.+.10*sin(uTime*7.+vL.g*40.)+.07*sin(uTime*13.7+vL.g*90.);totalEmissiveRadiance*=(.35+1.5*exp(-dot(vJ-vec2(.5+(vL.g-.5)*.5,.25),vJ-vec2(.5+(vL.g-.5)*.5,.25))*3.))*(.3+.7*diffuseColor.g/.07)*vL.r*fJ*smoothstep(.12,.75,uNoiteJ);'); });
}
const LADO = 340; // além disso a janela não chega a dois pontos na tela
export function iluminar(G) { // chamado na tela de carregamento, com as casas já no lugar
  const { cen, world: W, scene } = G, geo = moldura(), pl = new THREE.PlaneGeometry(1, 1).translate(0, 0, 0.035), mv = materialVidro(cen), mt = cen.de('tabua'), M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), poças = [], lotes = [];
  const casa = (x, z, a, y = soloAt(x, z)) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(Y, a), new THREE.Vector3(1, 1, 1));
  for (const R of G.reinos) { const C = R.cidade, l = []; if (!C || C.burgo) continue; for (const h of C.casario?.l || []) l.push([h.mt, vaos({ telha: 6.6, palha: 5.8, telhaM: 5, palhaM: 4.4 }[h.tipo])]); if (R.id === 'hrafnvik') for (const h of W.lugares.salas) l.push([casa(h.x, h.z, h.a), vaos(h.L)]); if (C.palacio) l.push([casa(C.palacio.x, C.palacio.z, C.palacio.yaw - PI / 2), palacio()]);
    const n = l.reduce((s, q) => s + q[1].length, 0); if (!n) continue; const A = new THREE.InstancedMesh(geo, mt, n), B = new THREE.InstancedMesh(pl, mv, n), g = new THREE.Group(), cor = new THREE.Color(); let i = 0; A.receiveShadow = true; g.add(A, B);
    for (const [m, v] of l) for (const [x, y, z, ry, w, h] of v) { M.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, ry), E.set(w, h, 1)).premultiply(m); A.setMatrixAt(i, M); B.setMatrixAt(i, M); const t = Math.abs(Math.sin(i * 12.9898 + R.x) * 43758.5453) % 1, acesa = t > 0.22 ? 0.75 + t * 0.6 : 0.05; B.setColorAt(i, cor.setRGB(acesa, (t * 7) % 1, 0)); i++; // algumas ficam apagadas: já dormiram
      if (acesa > 0.5 && y < 3) { P.set(x + Math.sin(ry) * 1.3, 0, z + Math.cos(ry) * 1.3).applyMatrix4(m); poças.push({ x: P.x, z: P.z, r: 4.2, q: 0.42 }); } }
    A.computeBoundingSphere(); B.computeBoundingSphere(); scene.add(g); lotes.push({ g, x: C.V.x, z: C.V.z }); }
  const banho = () => banhar([...W.fires.filter((f) => f.lit && !f.nau), ...poças]); banho(); const claro = new WeakMap(), acesos = () => { const l = [...W.fires]; for (const v of G.construcao?.vivas.values() || []) if (v.porta) { let f = claro.get(v); if (!f) claro.set(v, f = { ...v.porta, r: 6.5, q: 0.95, lit: true }); l.push(f); } return l; }; /* a casa que o jogador ergueu derrama luz pela porta e pela janela, como as outras */ const q0 = W.quadro; W.quadro = (p, f) => { q0(p, f); acender(cen); acompanhar(acesos); for (const l of lotes) l.g.visible = Math.hypot(p.x - l.x, p.z - l.z) < LADO; }; return banho;
}
