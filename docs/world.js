// Mundo: relevo, céu, mar, grama, floresta, vila, barco e fogueiras rúnicas.
import { naClareira } from './mundo/clareiras.js';
import * as THREE from 'three';
import { realcar, espelho } from './cenario/realce.js';
import { materialSolo } from './cenario/materiais.js'; import { Floresta, capim } from './cenario/plantas.js';
import { matagal } from './cenario/matagal.js'; import * as obras from './cenario/obras.js';
import * as of from './cenario/oficios.js'; import { encrespado, rendada } from './cenario/agua.js';
import { REINOS, relevo } from './mundo/ilhas.js';

// ---------- utilidades ----------
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
let seed = 7;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const semear = (n) => { seed = n; }, semente = () => seed; // sorteio próprio para cada reino, sem mexer no mapa de Hrafnvik
const rr = (a, b) => a + rnd() * (b - a);

const HX = new Int32Array(65536).fill(0x7fffffff), HY = new Int32Array(65536), HV = new Float64Array(65536); // sorteios já feitos: o relevo pergunta sempre pelos mesmos cantos
const h2 = (x, y) => { const i = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 8 & 65535; if (HX[i] === x && HY[i] === y) return HV[i]; const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453, r = s - Math.floor(s); if (x === (x | 0) && y === (y | 0)) { HX[i] = x; HY[i] = y; HV[i] = r; } return r; };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j;
  const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v) * 2 - 1;
}
function fbm(x, y, o = 4) { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= 0.5; } return s; }

// ---------- relevo ----------
export const SIZE = 480, N = 320, CELL = SIZE / N, HALF = SIZE / 2;
export const SITES = {
  village: { x: 0, z: 112, r: 46, f: 62, h: 4.5 },
  pyres: [
    { x: -98, z: 48, r: 15, h: 9 },
    { x: 104, z: 22, r: 15, h: 11 },
    { x: -12, z: -38, r: 16, h: 14 },
  ],
  barrow: { x: 48, z: -118, r: 22, h: 27 },
};
const flat = [SITES.village, ...SITES.pyres, SITES.barrow];
const V = SITES.village, [A, B, C] = SITES.pyres, W = SITES.barrow;
const roads = [[0, 175, V.x, V.z], [V.x, V.z, -55, 88], [-55, 88, A.x, A.z], [V.x, V.z, 50, 78], [50, 78, B.x, B.z],
  [V.x, V.z, 6, 40], [6, 40, C.x, C.z], [A.x, A.z, -60, -5], [-60, -5, C.x, C.z], [C.x, C.z, 30, -75], [30, -75, W.x, W.z]];

function roadDist(x, z) {
  let m = 1e9;
  for (const [ax, az, bx, bz] of roads) {
    const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    m = Math.min(m, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return m + noise(x * 0.12, z * 0.12) * 2;
}
function rawHeight(x, z) {
  const d = Math.hypot(x, z) + fbm(x * 0.013 + 3, z * 0.013) * 42;
  const land = smooth(207, 128, d);
  let h = lerp(-8, 7, land);
  const inland = smooth(0.55, 1, land);
  h += (fbm(x * 0.017, z * 0.017 + 40) * 15 + 4) * inland;
  const g = (cx, cz, s) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (s * s));
  const ridge = 1 - Math.abs(fbm(x * 0.028 + 8, z * 0.028, 5)) * 1.9;
  h += g(-98, -108, 50) * 66 * (0.55 + 0.5 * ridge) + g(125, -72, 34) * 34 * (0.5 + 0.5 * ridge) + g(48, -118, 46) * 15;
  h += fbm(x * 0.09, z * 0.09, 3) * 0.9 * inland;
  const rd = roadDist(x, z);
  for (const s of flat) h = lerp(h, s.h, smooth(s.f || s.r * 2.1, s.r * (s.f ? 0.9 : 0.85), Math.hypot(x - s.x, z - s.z)));
  return { h, rd };
}
const V1 = N + 1;
const H = new Float32Array(V1 * V1), M = new Float32Array(V1 * V1);
for (let j = 0; j < V1; j++) for (let i = 0; i < V1; i++) {
  const x = i * CELL - HALF, z = j * CELL - HALF, { h, rd } = rawHeight(x, z);
  let m = smooth(3.4, 1.4, rd);
  for (const s of flat) m = Math.max(m, smooth(s.r * 0.95, s.r * 0.45, Math.hypot(x - s.x, z - s.z) + noise(x * 0.2, z * 0.2) * 3));
  H[j * V1 + i] = h - (m > 0.5 ? 0.06 : 0); M[j * V1 + i] = m;
}
// suaviza as estradas para serem sempre caminháveis
const alisar = (H, M) => { for (let k = 0; k < 14; k++) for (let j = 1; j < N; j++) for (let i = 1; i < N; i++) { const p = j * V1 + i; if (M[p] > 0.25) H[p] = lerp(H[p], (H[p - 1] + H[p + 1] + H[p - V1] + H[p + V1]) / 4, 0.8); } };
alisar(H, M);
// ---------- as quatro ilhas: cada uma com sua grade de altura, separadas por mar aberto ----------
export const ILHAS = [{ id: 'hrafnvik', nome: 'Hrafnvik', lema: 'o reino dos corvos', x: 0, z: 0, H, M, vila: SITES.village, saida: [0, 1], neve: [27, 37], verde: [1, 1, 1, 24], tom: [1, 1, 1], cor: '#8c7a4c' }];
for (const R of REINOS) {
  const f = relevo(R, noise, fbm), H = new Float32Array(V1 * V1), M = new Float32Array(V1 * V1);
  for (let j = 0; j < V1; j++) for (let i = 0; i < V1; i++) { const x = i * CELL - HALF, z = j * CELL - HALF, { h, rd, S } = f(x, z); let m = smooth(3.2, 1.4, rd); for (const s of S) m = Math.max(m, smooth(s.r * 0.9, s.r * 0.4, Math.hypot(x - s.x, z - s.z) + noise(x * 0.2, z * 0.2) * 3)); H[j * V1 + i] = h - (m > 0.5 ? 0.06 : 0); M[j * V1 + i] = m; }
  alisar(H, M); ILHAS.push({ ...R, H, M });
}
export const ilhaEm = (x, z) => { for (const I of ILHAS) if (Math.abs(x - I.x) < HALF && Math.abs(z - I.z) < HALF) return I; return null; };
export const ilhaPerto = (x, z) => ILHAS.reduce((a, b) => (Math.hypot(x - b.x, z - b.z) < Math.hypot(x - a.x, z - a.z) ? b : a));
function sample(F, x, z, out) {
  const u = (x + HALF) / CELL, v = (z + HALF) / CELL, i = Math.floor(u), j = Math.floor(v);
  if (i < 0 || j < 0 || i >= N || j >= N) return out;
  const f = u - i, g = v - j, p = j * V1 + i, a = F[p], d = F[p + 1], b = F[p + V1], c = F[p + V1 + 1];
  return f + g < 1 ? a + (d - a) * f + (b - a) * g : c + (b - c) * (1 - f) + (d - c) * (1 - g);
}
export const soloAt = (x, z) => { const I = ilhaEm(x, z); return I ? sample(I.H, x - I.x, z - I.z, -8) : -8; };
export const dirtAt = (x, z) => { const I = ilhaEm(x, z); return I ? sample(I.M, x - I.x, z - I.z, 0) : 0; };
// píeres e conveses: chão de madeira por cima do relevo. Eixo comprido em (cos a, -sen a); alt(u, v) devolve a altura
export const plataformas = [];
export const heightAt = (x, z) => {
  let h = soloAt(x, z); for (const p of plataformas) { const dx = x - p.x, dz = z - p.z; if (dx * dx + dz * dz > p.r2) continue; const u = dx * p.c - dz * p.s, v = dx * p.s + dz * p.c; if (Math.abs(u) < p.w && Math.abs(v) < (p.larg ? p.larg(u) : p.d)) h = Math.max(h, p.alt(u, v)); } return h;
};
export function plataforma(x, z, a, w, d, alt, larg) { const p = { x, z, a, w, d, alt, larg, c: Math.cos(a), s: Math.sin(a), r2: w * w + d * d + 1 }; plataformas.push(p); return p; }
export const slopeAt = (x, z) => Math.hypot(heightAt(x + 1, z) - heightAt(x - 1, z), heightAt(x, z + 1) - heightAt(x, z - 1)) / 2;

// ponto onde o mar encontra a praia, ao sul da vila
let shore = V.z; while (heightAt(0, shore) > 0.9 && shore < 235) shore += 0.5;
export const START = { x: 1.5, z: shore - 3 };

// ---------- uniformes e trechos de GLSL comuns ----------
export const U = {
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() },
  uGlow: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() }, uNight: { value: 0 }, uAurora: { value: 0 },
  uPlayer: { value: new THREE.Vector3() }, uMap: { value: null }, uFogD: { value: 0.005 }, uDet: { value: 1 },
  uOrg: { value: new THREE.Vector2() }, uVerde: { value: new THREE.Vector4(1, 1, 1, 24) }, uMar: { value: 0.75 }, uGelo: { value: 0 }, uTempo: { value: 0 }, uManha: { value: 0 }, uVao: { value: 0 }, uMolha: { value: 0 },
  uBravo: { value: 0 }, uChuva: { value: 0 }, uOnd: { value: null }, uEsp: { value: null }, // ondulação de tempestade, chuva na água, texturas da água
  uLuz: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uNau: { value: Array.from({ length: 4 }, () => new THREE.Matrix4()) }, uNauD: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, // chamas que brilham na água; cascos perto da câmera
};
const half = THREE.DataUtils.toHalfFloat;
for (const I of ILHAS) { const t = I.tex = new Uint16Array(V1 * V1 * 4); for (let p = 0; p < V1 * V1; p++) { t[p * 4] = half(I.H[p]); t[p * 4 + 1] = half(I.M[p]); t[p * 4 + 3] = 0; } const m = I.mapa = new THREE.DataTexture(t, V1, V1, THREE.RGBAFormat, THREE.HalfFloatType); m.minFilter = m.magFilter = THREE.LinearFilter; m.needsUpdate = true; I.org = new THREE.Vector2(I.x, I.z); }
U.uMap.value = ILHAS[0].mapa;
let atual = ILHAS[0];
export function regiao(x, z) { // capim e espuma leem o mapa da ilha mais próxima
  const I = ilhaPerto(x, z); if (I === atual) return; atual = I; U.uMap.value = I.mapa; U.uOrg.value.copy(I.org); U.uVerde.value.set(...I.verde); U.uGelo.value = I.id === 'vetrheim' ? 1 : 0;
}
// ---------- ondas de verdade: a mesma conta no desenho do mar e nos barcos ----------
const monta = (L) => L.map(([x, z, l, a]) => { const k = 6.28318 / l; return [x * k, z * k, Math.sqrt(9.8 * k) * 0.85, a]; }), BICO = 1.3, MEIO = 1.4693, ALTO = 1.6984; // crista aguda e vale largo, como no mar
const ONDAS = monta([[0.86, 0.51, 66, 0.62], [-0.3, 0.95, 41, 0.4], [0.9, -0.43, 26, 0.25], [0.6, -0.8, 16.5, 0.13], [0.97, 0.24, 9.5, 0.05]]), BRAVAS = monta([[0.8, 0.6, 118, 1.02], [0.62, 0.78, 71, 0.72], [0.97, -0.22, 43, 0.44], [0.35, 0.94, 27, 0.21]]); // BRAVAS: só com tempestade
const ONDA5 = Float64Array.from(ONDAS.flat()), BRAVA4 = Float64Array.from(BRAVAS.flat()); // os mesmos números em fila: onda() roda milhares de vezes por quadro e assim não deixa lixo na memória
export function onda(x, z, t = U.uTime.value) { const f = smooth(2.2, 7.5, -soloAt(x, z)); if (f < 1e-3) return 0; let y = 0; for (let i = 0; i < ONDA5.length; i += 4) y += ONDA5[i + 3] * (Math.exp(BICO * Math.sin(ONDA5[i] * x + ONDA5[i + 1] * z + ONDA5[i + 2] * t)) - MEIO); y *= U.uMar.value; const m = U.uBravo.value; if (m > 0.004) { let q = 0; for (let i = 0; i < BRAVA4.length; i += 4) q += BRAVA4[i + 3] * (Math.exp(BICO * Math.sin(BRAVA4[i] * x + BRAVA4[i + 1] * z + BRAVA4[i + 2] * t)) - MEIO); y += q * m; } return y / ALTO * f * abrigo(x, z); }
// perto das ilhas o mar é mais manso: portos e praias ficam abrigados; em volta da taberna do mar também
const CALMO = [150, 330, 0.5], TABERNA = [-195, 380]; function abrigo(x, z) { let d = 1e9; for (const I of ILHAS) d = Math.min(d, Math.hypot(x - I.x, z - I.z)); return lerp(CALMO[2], 1, smooth(CALMO[0], CALMO[1], d)) * lerp(1, lerp(0.3, 1, smooth(40, 115, Math.hypot(x - TABERNA[0], z - TABERNA[1]))), U.uBravo.value); }
const somaGL = (L) => L.map(([a, b, w, h]) => `a=${a.toFixed(6)}*p.x+${b.toFixed(6)}*p.y+${w.toFixed(6)}*t;c=exp(${BICO}*sin(a));r+=${(h / ALTO).toFixed(5)}*vec3(c-${MEIO},vec2(${a.toFixed(6)},${b.toFixed(6)})*(${BICO}*c*cos(a)));`).join('');
const ONDAFN = `uniform float uMar,uBravo;vec3 mar(vec2 p,float t){vec3 r=vec3(0.),q;float a,c;${somaGL(ONDAS)}q=r*uMar;if(uBravo>.004){r=vec3(0.);${somaGL(BRAVAS)}q+=r*uBravo;}return q;}
float abrigo(vec2 p){float d=1e9;${ILHAS.map((I) => `d=min(d,distance(p,vec2(${I.x.toFixed(1)},${I.z.toFixed(1)})));`).join('')}return mix(${CALMO[2]},1.,smoothstep(${CALMO[0].toFixed(1)},${CALMO[1].toFixed(1)},d))*mix(1.,mix(.3,1.,smoothstep(40.,115.,distance(p,vec2(${TABERNA[0].toFixed(1)},${TABERNA[1].toFixed(1)})))),uBravo);}`;

export const NOISE = `
float hsh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}
`;
export const MAPFN = `
uniform sampler2D uMap;uniform vec2 uOrg;
vec2 muv(vec2 w){return ((w-uOrg+${HALF.toFixed(1)})/${CELL.toFixed(4)}+.5)/${V1.toFixed(1)};}
vec4 land(vec2 w){vec2 u=muv(w);if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return vec4(-8,0,0,0);return texture2D(uMap,u);}
`;
export const SUPFN = `${MAPFN}${ONDAFN}float supAgua(vec2 p){return mar(p,uTime).x*smoothstep(2.2,7.5,-land(p).r)*abrigo(p);}`;
const SKYFN = `
uniform vec3 uSun,uZen,uHor,uGlow;
vec3 skyBase(vec3 d){float y=max(d.y,0.);vec3 c=mix(uHor,uZen,1.-exp(-y*3.6));
float s=max(dot(d,uSun),0.);c+=uGlow*(pow(s,5.)*.45*exp(-y*2.5)+pow(s,48.)*.55);return c;}
`;
// Névoa global: puxa para a cor do horizonte e brilha na direção do sol
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG\nvFogW=transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogDensity;varying vec3 vFogW;uniform vec3 uSunF,uGlowF;\n#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
float fd=length(vFogW);float fogFactor=1.-exp(-fogDensity*fogDensity*fd*fd);
float fs=max(dot(vFogW/fd,uSunF),0.);
gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor+uGlowF*pow(fs,5.)*.45,fogFactor);
#endif`;

// Prepara um material padrão: névoa solar + modificações próprias
export function tune(mat, key = 'base', hook) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uSunF = U.uSun; s.uniforms.uGlowF = U.uGlow; s.uniforms.uTime = U.uTime;
    hook?.(s); if (mat.name.startsWith('obra:')) realcar(s, mat.name.slice(5), U); else if (/^(solo|pedra|cova|lajes)$/.test(key)) s.fragmentShader = espelho(s.fragmentShader);
  };
  const k = mat.name.startsWith('obra:') ? key + '+' : key; mat.customProgramCacheKey = () => k;
  return mat;
}

// ---------- terreno ----------
function terrain(cen, I0) { const { H, x: X0, z: Z0 } = I0; // 25 blocos: só os visíveis são desenhados
  const pos = new Float32Array(V1 * V1 * 3), nor = new Float32Array(V1 * V1 * 3), n = new THREE.Vector3(), G = new THREE.Group(), m = materialSolo(cen, I0), Q = N / 5;
  for (let j = 0; j < V1; j++) for (let i = 0; i < V1; i++) {
    const p = j * V1 + i; pos.set([i * CELL - HALF + X0, H[p], j * CELL - HALF + Z0], p * 3);
    const hx = (H[p - (i > 0)] - H[p + (i < N)]) / (CELL * 2), hz = (H[p - (j > 0 ? V1 : 0)] - H[p + (j < N ? V1 : 0)]) / (CELL * 2); n.set(hx, 1, hz).normalize().toArray(nor, p * 3);
  }
  for (let bj = 0; bj < 5; bj++) for (let bi = 0; bi < 5; bi++) {
    const P = [], K = [], I = []; for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) { const p = ((bj * Q + j) * V1 + bi * Q + i) * 3; P.push(pos[p], pos[p + 1], pos[p + 2]); K.push(nor[p], nor[p + 1], nor[p + 2]); if (i < Q && j < Q) { const a = j * (Q + 1) + i, b = a + Q + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); const k = new THREE.Mesh(g, m); k.receiveShadow = k.castShadow = true; k.renderOrder = 0.5; G.add(k); // o chão vem depois das casas e árvores: o que elas tapam não é pintado à toa
  }
  return G;
}

// ---------- céu, mar, fiordes ----------
function sky() {
  const m = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.999999;}',
    fragmentShader: `varying vec3 vD;uniform float uTime,uNight,uAurora,uTempo;uniform vec3 uSunCol;${NOISE}${SKYFN}
    void main(){vec3 d=normalize(vD);vec3 c=skyBase(d);float s=max(dot(d,uSun),0.);
      c+=uSunCol*(smoothstep(.9993,.9997,s)*mix(9.,2.2,uNight)+pow(s,700.)*.7)*smoothstep(.5,.1,uTempo);
      if(d.y>0.){
        vec2 q=d.xz/(d.y+.16);
        float st=step(.9965,hsh(floor(q*170.)))*uNight*smoothstep(.02,.3,d.y)*(1.-uTempo);
        c+=st*(.5+.5*sin(uTime*2.+q.x*300.))*.8;
        vec3 au=vec3(0);
        for(int i=0;i<7;i++){float k=float(i)/7.;vec2 a=d.xz/(d.y+.1)*(1.+k*.32);
          float w=a.y*.55+sin(a.x*.8+uTime*.06)*.75+fb(a*.9+uTime*.025)*1.7;
          float b=pow(max(0.,1.-abs(fract(w*.5)-.5)*3.4),3.);
          au+=mix(vec3(.05,1.,.5),vec3(.45,.2,1.),k)*b*(1.-k)*.21;}
        c+=au*uAurora*(1.-uTempo)*smoothstep(.05,.3,d.y)*(1.-smoothstep(.75,1.,d.y)*.5);
        float n=fb(q*1.1+uTime*.006),n2=fb(q*2.7-uTime*.004+n);
        float cl=smoothstep(.45-uTempo*.5,.8-uTempo*.3,n*.65+n2*.45)*smoothstep(.0,.2-uTempo*.12,d.y);
        vec3 lit=mix(uHor*.62,uHor*.8+uGlow*(.3+1.2*pow(s,3.)),smoothstep(.75,.45,n));
        lit=mix(lit,uHor*(.55+.6*smoothstep(.9,.25,n*.6+n2*.4)),uTempo);c=mix(c,lit,cl*mix(mix(.8,.4,uAurora),.95,uTempo));
      }
      gl_FragColor=vec4(c,1.);}`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), m); s.frustumCulled = false; s.renderOrder = 0.6; return s; // por último, colado no fundo: só pinta onde se vê céu
}
function sea() {
  U.uOnd.value = encrespado(); U.uEsp.value = rendada();
  const m = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, // a água apaga o alfa: é ali que o pós-processo desenha os reflexos
    vertexShader: `varying vec3 vW;varying float vA;uniform float uTime;${MAPFN}${ONDAFN}void main(){vec4 w=modelMatrix*vec4(position,1.);vA=smoothstep(2.2,7.5,-land(w.xz).r)*abrigo(w.xz);vec3 o=mar(w.xz,uTime);w.y+=o.x*vA;vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 vW;varying float vA;uniform float uTime,uFogD,uChuva,uTempo,uNight,uDet;uniform vec3 uSunCol;uniform sampler2D uOnd,uEsp;uniform vec4 uLuz[6];uniform mat4 uNau[4];uniform vec4 uNauD[4];${NOISE}${MAPFN}${ONDAFN}${SKYFN}
    vec2 soma=vec2(0.);float s2=0.;
    void camada(vec2 p,float ang,float tam,vec2 anda,float forca){float c=cos(ang),s=sin(ang);vec2 q=vec2(c*p.x+s*p.y,-s*p.x+c*p.y)/tam+anda*uTime/tam;vec4 t=texture2D(uOnd,q);vec2 d=(t.xy-.5)*6.4;soma+=vec2(c*d.x-s*d.y,s*d.x+c*d.y)*forca;s2+=max(0.,t.a*10.-dot(d,d))*forca*forca;}
    vec2 pingos(vec2 p,float k){vec2 i=floor(p),f=fract(p);float h=hsh(i+k),t=fract(uTime*1.35+h*7.);vec2 d=f-(.5+.5*(vec2(hsh(i+k+3.1+floor(uTime*1.35+h*7.)),hsh(i+k+8.7+floor(uTime*1.35+h*7.)))-.5));float r=length(d),e=r-t*.42;return d/max(r,.02)*cos(e*42.)*smoothstep(.09,0.,abs(e))*(1.-t)*step(h,uChuva);}
    void main(){vec3 v=vW-cameraPosition;float dist=length(v);v/=dist;vec2 P=vW.xz;
      float casco=0.,junto=0.;for(int i=0;i<4;i++){vec4 D=uNauD[i];if(D.x<.1)break;vec3 q=(uNau[i]*vec4(vW,1.)).xyz;float u=abs(q.z)/D.x;if(u<1.3&&abs(q.x)<5.){float uu=min(u,1.),k=smoothstep(.95,1.3,u),lb=D.y*(1.-pow(uu,2.6))+.06,qi=pow(uu,4.)*D.w,bo=D.w>1.?1.15+pow(uu,3.)*1.7:.62+pow(uu,3.)*.5,w=lb*pow(clamp((q.y-qi)/(bo-qi),0.,1.),.4);
        if(u<.985&&abs(q.x)<w-.07)discard; // dentro do casco não há mar
        float d=max(abs(q.x)-w,(u-1.)*D.x);casco=max(casco,smoothstep(.95+D.z*.5,.0,d)*(.3+.8*D.z)*(1.-k*.4));junto=max(junto,smoothstep(.8,0.,d));}}
      float cresp=.55+.45*clamp(uMar,0.,1.5)+.5*uBravo;
      camada(P,.35,3.9,vec2(.42,.06),.050*cresp);camada(P,-.75,9.3,vec2(.85,-.1),.062*cresp);camada(P,1.15,27.,vec2(1.5,.2),.050*cresp);if(uDet>.5)camada(P,2.3,1.45,vec2(.2,.1),.042*cresp*smoothstep(45.,8.,dist));
      vec3 on=mar(P,uTime)*vA;float H=on.x/(uMar*.95+uBravo*1.75+.2); // altura relativa: 1 = crista bem alta
      vec2 inc=soma+on.yz*smoothstep(1100.,160.,dist);s2+=.0007+dot(on.yz,on.yz)*.25*smoothstep(160.,1100.,dist);
      if(uChuva>.03){float p=smoothstep(34.,6.,dist);if(p>0.)inc+=(pingos(P*2.3,1.)+pingos(P*3.7+.4,5.))*.32*p*uChuva;s2+=.006*uChuva*p;}
      vec3 n=normalize(vec3(-inc.x,1.,-inc.y));float dep=max(0.,-land(P).r+vW.y*.4);
      float sg=sqrt(s2+.0009*min(dist,300.)*.03),nv=max(dot(-v,n),.03),fr=.02+.98*pow(1.-nv,5.*exp(-2.69*sg))/(1.+22.7*pow(sg,1.5));
      vec3 r=reflect(v,n);r.y=abs(r.y)*(1.-sg*.4)+sg*.22;r=normalize(r);
      vec3 amb=uHor*.5+uZen*.5,ceu=skyBase(r);ceu*=.86+.3*texture2D(uEsp,r.xz/(r.y+.35)*.11+uTime*.002).b*(1.-uTempo*.4);
      float sol=1.-uTempo*.97;vec3 luz=amb*.95+uSunCol*max(uSun.y,.08)*.3*sol;
      vec3 fundo=mix(vec3(.010,.062,.074),vec3(.022,.056,.058),uTempo),raso=vec3(.05,.27,.25);
      vec3 body=mix(raso,fundo,1.-exp(-dep*vec3(1.1,.55,.6)))*luz; // o vermelho some primeiro
      float cima=max(0.,H+.25),contra=pow(max(dot(v,normalize(vec3(uSun.x,uSun.y*.3,uSun.z))),0.),4.); // luz que atravessa o alto da onda
      body+=vec3(.018,.15,.12)*(luz*.5*cima*pow(max(0.,dot(-v,n)),2.)+uSunCol*sol*.55*cima*contra)*smoothstep(1.5,6.,dep)*(1.-junto*.6);
      vec3 c=mix(body*(1.-junto*.35),ceu,fr);
      vec3 h=normalize(uSun-v);float nh=max(dot(n,h),.02),sr=s2+.0016,D=exp(-(1.-nh*nh)/(nh*nh)/sr)/(3.1416*sr*nh*nh*nh*nh);c+=uSunCol*min(D*(.02+.98*pow(1.-max(dot(h,-v),0.),5.))*.3/max(.12,dot(n,uSun)),9.)*sol*sol;
      // espuma: renda que nasce na crista, escorre pelas costas da onda e some
      vec2 fp=P+on.yz*2.5;vec4 e1=texture2D(uEsp,fp*.085+uTime*vec2(.006,.004)),e2=texture2D(uEsp,fp*.31-uTime*vec2(.009,.005));float renda=e1.r*.42+e2.r*.26+e1.b*.3+e2.b*.22-.04;
      float costas=dot(normalize(on.yz+vec2(1e-4)),vec2(.83,.55)),forte=clamp(.10+.34*(uMar-.7)+.62*uBravo,0.,1.);
      float q=forte*.74*smoothstep(.58,1.2,H+(e1.b-.5)*.9+(e2.b-.5)*.3)+forte*.5*smoothstep(-.35,.75,H)*smoothstep(-.1,.8,costas)*e1.b;q*=vA>.3?1.:vA*3.3;
      float foam=smoothstep(1.-q*.98,1.36-q*.72,renda+.16)*smoothstep(420.,120.,dist)+forte*.2*smoothstep(.6,1.1,H)*smoothstep(90.,420.,dist);
      vec2 vt=vec2(dot(P,vec2(.55,-.83))*.21,dot(P,vec2(.83,.55))*.018+uTime*.02);foam+=(smoothstep(.55,.86,texture2D(uEsp,vt).b*.8+e2.a*.28*smoothstep(90.,30.,dist))*.42+smoothstep(.62,.9,texture2D(uEsp,vt*vec2(2.7,1.9)).b*.75+e2.r*.32*smoothstep(90.,30.,dist))*.3)*vA*uBravo*smoothstep(230.,40.,dist); // riscos do vento
      foam+=smoothstep(1.-casco*.62,1.42-casco*.55,renda+.3)*min(.9,casco*1.4);
      float sw=sin(dep*3.2-uTime*1.05+e1.b*6.)*.5+.5;foam+=smoothstep(1.8,.1,dep)*smoothstep(.42,.86,renda+pow(sw,3.)*.42)+smoothstep(.17,.02,dep)*(.35+.5*e2.g);
      foam=clamp(foam,0.,.94);vec3 branco=(amb*1.02+uSunCol*(.10+.2*max(dot(n,uSun),0.))*(1.-uTempo*.6))*(.56+.5*renda+.4*(e1.b-.5)+.3*(e2.b-.5));c=mix(c,branco,foam);
      for(int i=0;i<6;i++){vec4 L=uLuz[i];if(L.w<=0.)break;vec3 l=L.xyz-vW;float d2=dot(l,l);l/=sqrt(d2);vec3 hh=normalize(l-v);float k=max(dot(n,hh),.02),t2=(1.-k*k)/(k*k),a=s2*1.4+.006,E=exp(-t2/a)/(3.1416*a*k*k*k*k),at=L.w/(1.+d2*.055);
        c+=vec3(1.,.44,.13)*at*(min(E*(.03+.97*pow(1.-max(dot(hh,-v),0.),5.)),5.)*1.05/(1.+d2*.003)+max(dot(n,l),0.)*(foam*.16+.02));} // tocha na água: risco de fogo que treme
      float a=mix(.36,.985,1.-exp(-dep*.95));a=max(a,max(fr,foam*.95))*smoothstep(0.,.07,dep);
      float f=1.-exp(-uFogD*uFogD*dist*dist*.55);
      c=mix(c,skyBase(normalize(vec3(v.x,.0,v.z))),f);
      gl_FragColor=vec4(c,max(a,f));}`,
  });
  const P = [0, 0, 0], I = [], S = 128, R = 96, raio = (j) => 1.2 * j + 1500 * (j / R) ** 4.2 * 0.93; // malha em anéis: fina perto da câmera, larga no horizonte
  for (let j = 1; j <= R; j++) for (let i = 0; i < S; i++) { const a = (i + (j % 2) * 0.5) / S * 6.28318; P.push(Math.cos(a) * raio(j), 0, Math.sin(a) * raio(j)); }
  for (let i = 0; i < S; i++) I.push(0, 1 + (i + 1) % S, 1 + i); for (let j = 1; j < R; j++) for (let i = 0; i < S; i++) { const a = 1 + (j - 1) * S + i, b = 1 + (j - 1) * S + (i + 1) % S, c = a + S, d = b + S; if (j % 2) I.push(a, b, d, a, d, c); else I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const s = new THREE.Mesh(g, m); s.frustumCulled = false; s.renderOrder = 1; return s;
}
function fjords() { // cordilheira distante que fecha o horizonte: cristas afiadas, vales, mata no pé e neve no alto
  const S = 900, R = 34, pos = new Float32Array((S + 1) * (R + 1) * 3), idx = [], crista = (x, z) => { let a = 0.55, s = 0, p = 1; for (let i = 0; i < 6; i++) { let r = 1 - Math.abs(noise(x, z)); r *= r; s += a * r * p; p = clamp(r * 1.7); x = x * 2.07 + 13; z = z * 2.07 + 7; a *= 0.5; } return s; };
  for (let i = 0; i <= S; i++) { const a = (i % S) / S * Math.PI * 2, x = Math.cos(a), z = Math.sin(a), alto = 0.6 + 0.55 * smooth(-0.35, 0.45, noise(x * 1.7 + 4, z * 1.7)) + 0.3 * smooth(0.1, 0.7, noise(x * 3.1 + 20, z * 3.1 + 6));
    for (let j = 0; j <= R; j++) { const t = j / R, rad = 1050 + t * 520, k = rad * 0.0048, serra = Math.sin(Math.min(1, t * 1.35) * Math.PI * 0.5) * (t > 0.74 ? 1 - (t - 0.74) * 1.6 : 1); pos.set([x * rad, serra * (30 + 372 * alto * crista(x * k + 9, z * k + 31) ** 1.25) - 6, z * rad], (i * (R + 1) + j) * 3); if (i < S && j < R) { const p = i * (R + 1) + j; idx.push(p, p + R + 1, p + 1, p + 1, p + R + 1, p + R + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); { const n = g.attributes.normal, f = S * (R + 1); for (let j = 0; j <= R; j++) { const v = new THREE.Vector3().fromBufferAttribute(n, j).add(new THREE.Vector3().fromBufferAttribute(n, f + j)).normalize(); n.setXYZ(j, v.x, v.y, v.z); n.setXYZ(f + j, v.x, v.y, v.z); } }
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vW,vN,vL;void main(){vL=position;vW=(modelMatrix*vec4(position,1.)).xyz;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vW,vN,vL;uniform vec3 uSunCol;uniform float uTempo,uNight;${NOISE}${SKYFN}
    float rel(vec3 p){return fb(p.xz*.035+p.y*.02)+.5*fb(p.xz*.11+p.y*.07);}
    void main(){vec3 n=normalize(vN);n*=sign(n.y+.0001);vec3 d=normalize(vW-cameraPosition);
      float b=rel(vL),e=6.;n=normalize(n+vec3(b-rel(vL+vec3(e,0,0)),0.,b-rel(vL+vec3(0,0,e)))*1.5);
      float faixa=.5+.5*sin(vL.y*.22+b*7.);vec3 rocha=mix(vec3(.075,.08,.09),vec3(.17,.16,.155),b*.7)*mix(.82,1.1,faixa);
      float mata=smoothstep(95.,30.,vL.y+b*46.)*smoothstep(.45,.75,n.y);vec3 alb=mix(rocha,vec3(.03,.055,.035),mata);
      float neve=smoothstep(105.,185.,vL.y+(b-.7)*70.)*smoothstep(.36,.62,n.y+(b-.7)*.25);alb=mix(alb,vec3(.78,.83,.92),neve);
      vec3 c=alb*(uSunCol*max(dot(n,uSun),0.)*.95+uZen*.55+uHor*.32);
      float ne=mix(.80,.30,smoothstep(0.,210.,vW.y));ne=mix(ne,1.,uTempo*.93);
      gl_FragColor=vec4(mix(c,skyBase(vec3(d.x,0.,d.z)),ne),1.);}`,
  }));
}

// ---------- colisores ----------
const hash = new Map(), key = (x, z) => (Math.floor(x / 8) + 500) * 1000 + Math.floor(z / 8) + 500;
export const boxes = [], moveis = []; // moveis: mastros e bancos dos navios, que mudam de lugar
export function addCircle(x, z, r) {
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = key(x + i * 8, z + j * 8); if (!hash.has(k)) hash.set(k, []); hash.get(k).push([x, z, r]); }
}
export function tirarCirculo(x, z) { // uma árvore ou pedra que saiu do caminho
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = key(x + i * 8, z + j * 8), l = hash.get(k); if (l) hash.set(k, l.filter((c) => Math.abs(c[0] - x) > 0.01 || Math.abs(c[1] - z) > 0.01)); }
}
export function collide(p, rad) { // empurra p para fora dos obstáculos
  const l = hash.get(key(p.x, p.z));
  if (l) for (let i = 0; i < l.length; i++) { const o = l[i], x = o[0], z = o[1], dx = p.x - x, dz = p.z - z, m = o[2] + rad; if (dx * dx + dz * dz > m * m * 1.001) continue; const d = Math.hypot(dx, dz); if (d < m && d > 1e-4) { p.x = x + dx / d * m; p.z = z + dz / d * m; } }
  for (const m of moveis) { const dx = p.x - m.x, dz = p.z - m.z, r = m.r + rad; if (dx * dx + dz * dz > r * r * 1.001) continue; const d = Math.hypot(dx, dz); if (d < r && d > 1e-4) { p.x = m.x + dx / d * r; p.z = m.z + dz / d * r; } }
  for (const b of boxes) {
    const dx = p.x - b.x, dz = p.z - b.z; if (dx * dx + dz * dz > 200) continue;
    const c = Math.cos(b.a), s = Math.sin(b.a); let u = dx * c - dz * s, v = dx * s + dz * c;
    const ex = b.w + rad - Math.abs(u), ez = b.d + rad - Math.abs(v);
    if (ex > 0 && ez > 0) { if (ex < ez) u += Math.sign(u) * ex; else v += Math.sign(v) * ez; p.x = b.x + u * c + v * s; p.z = b.z - u * s + v * c; }
  }
}

export const pedras = (x, z) => hash.get(key(x, z)); // troncos e pedras em volta de um ponto
export function blocked(x, y, z) { // a câmera bateria em pedra, muro ou casa?
  const h = y - heightAt(x, z);
  if (h < 3) { const l = hash.get(key(x, z)); if (l) for (let i = 0; i < l.length; i++) { const o = l[i]; if (o[2] >= 0.6 && Math.hypot(x - o[0], z - o[1]) < o[2] + 0.15) return true; } }
  if (h < 5) for (const b of boxes) { if (b.baixo && h > b.baixo) continue; const dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz > 220) continue; const c = Math.cos(b.a), s = Math.sin(b.a); if (Math.abs(dx * c - dz * s) < b.w + 0.6 && Math.abs(dx * s + dz * c) < b.d + 0.5) return true; }
  return false;
}

export function tronco(x, y, z) { // uma flecha bateria em árvore, pedra ou parede?
  const h = y - soloAt(x, z); if (h < 7) for (const [a, b, r] of hash.get(key(x, z)) || []) if (Math.hypot(x - a, z - b) < Math.min(r, h > 2.5 ? 0.3 : r)) return true;
  if (h < 4) for (const b of boxes) { if (b.baixo && h > b.baixo) continue; const dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz > 200) continue; if (Math.abs(dx * Math.cos(b.a) - dz * Math.sin(b.a)) < b.w && Math.abs(dx * Math.sin(b.a) + dz * Math.cos(b.a)) < b.d) return true; }
  return false;
}

function scatter(scene, cen) {
  const T = [];
  const place = (kind, x, z, s, tint) => T.push({ kind, x, z, s, tint });
  const far = (x, z, m) => flat.every((q) => Math.hypot(x - q.x, z - q.z) > q.r + m);
  for (let i = 0; i < 9000 && T.length < 1500; i++) {
    const x = rr(-205, 205), z = rr(-205, 205), h = heightAt(x, z);
    if (h < 2.8 || h > 36 || slopeAt(x, z) > 0.75 || dirtAt(x, z) > 0.08 || !far(x, z, 1)) continue;
    if (fbm(x * 0.022 + 50, z * 0.022, 3) + rnd() * 0.5 < 0.2) continue;
    if (T.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < 7)) continue;
    const birch = h < 13 && noise(x * 0.03 + 90, z * 0.03) > 0.25 && rnd() < 0.75;
    const snowy = smooth(22, 34, h);
    place(birch ? 2 : rnd() < 0.5 ? 0 : 1, x, z, rr(0.72, 1.35), birch ? [rr(0.85, 1.2), rr(0.7, 1.05), rr(0.6, 1)] : [lerp(rr(0.8, 1.25), 3, snowy), lerp(rr(0.85, 1.2), 2.6, snowy), lerp(rr(0.8, 1.1), 3.4, snowy)]);
    if (naClareira(ILHAS[0], x, z)) T.at(-1).fora = true; else addCircle(x, z, birch ? 0.25 : 0.38);
  }
  for (let i = 0; i < 520; i++) {
    const x = rr(-215, 215), z = rr(-215, 215), h = heightAt(x, z);
    if (h < -2 || dirtAt(x, z) > 0.1 || !far(x, z, 0)) continue;
    const s = rnd() < 0.18 ? rr(1.4, 2.9) : rr(0.25, 0.9), g = rr(0.75, 1.1);
    place(3, x, z, s, [g, g, g]); if (naClareira(ILHAS[0], x, z)) T.at(-1).fora = true; else if (s > 0.6) addCircle(x, z, s * 0.92);
  }
  for (let i = T.length; i--;) if (T[i].fora) T.splice(i, 1); // clareiras das cabanas e do haras
  // sombra das copas: escurece o chão, troca grama por folhas e abafa o capim
  for (const t of T) { const R = t.kind === 3 ? t.s * 1.5 : t.kind === 2 ? 2.8 * t.s : 3.6 * t.s, f = t.kind === 3 ? (t.s > 0.6 ? 0.5 : 0) : t.kind === 2 ? 0.45 : 0.75; sombra(t.x, t.z, R, f); }
  return new Floresta(scene, cen, T.filter((t) => t.kind < 3), T.filter((t) => t.kind === 3), soloAt);
}
export function sombra(x, z, R, f, caixa) { const I = ilhaEm(x, z); if (!I) return; const { tex } = I; x -= I.x; z -= I.z; const n = Math.ceil((caixa ? Math.max(caixa.w, caixa.d) + 3 : R) / CELL), ci = Math.round((x + HALF) / CELL), cj = Math.round((z + HALF) / CELL); for (let j = Math.max(0, cj - n); j <= Math.min(N, cj + n); j++) for (let i = Math.max(0, ci - n); i <= Math.min(N, ci + n); i++) { const dx = i * CELL - HALF - x, dz = j * CELL - HALF - z; let k; if (caixa) { const c = Math.cos(caixa.a), s = Math.sin(caixa.a); k = 1 - Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - caixa.w), Math.max(0, Math.abs(dx * s + dz * c) - caixa.d)) / 1.8; } else k = 1 - Math.hypot(dx, dz) / R; if (k <= 0) continue; const p = (j * V1 + i) * 4 + 2, v = THREE.DataUtils.fromHalfFloat(tex[p]); tex[p] = half(1 - (1 - v) * (1 - f * Math.min(1, k * 1.5))); } I.mapa.needsUpdate = true; }

// chão pisado: abre terra batida em círculos e trilhas; devolve quem desfaz. Só muda o desenho, não a física
export function pisar(l) { // cada item: x, z, r, f e, se for trilha, x2 e z2
  const antes = new Map(); let I = null; for (const q of l) { I = ilhaEm(q.x, q.z); if (!I) continue; const { tex } = I, ax = q.x - I.x, az = q.z - I.z, bx = (q.x2 ?? q.x) - I.x, bz = (q.z2 ?? q.z) - I.z, L2 = (bx - ax) ** 2 + (bz - az) ** 2, c = (v) => Math.min(N, Math.max(0, Math.round((v + HALF) / CELL))), e = q.r + CELL; for (let j = c(Math.min(az, bz) - e); j <= c(Math.max(az, bz) + e); j++) for (let i = c(Math.min(ax, bx) - e); i <= c(Math.max(ax, bx) + e); i++) { const x = i * CELL - HALF, z = j * CELL - HALF, t = L2 ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L2)) : 0, d = Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t), k = Math.min(1, (1 - d / (q.r + 0.6)) * 2.2) * (q.f ?? 0.75); if (k <= 0) continue; const p = (j * V1 + i) * 4 + 1, v = THREE.DataUtils.fromHalfFloat(tex[p]); if (k <= v) continue; if (!antes.has(p)) antes.set(p, tex[p]); tex[p] = half(k); } I.mapa.needsUpdate = true; }
  return () => { if (!I) return; for (const [p, v] of antes) I.tex[p] = v; I.mapa.needsUpdate = true; };
}

// Runas talhadas por traços, sem depender de fontes
const RUNES = [[[0, 0, 0, 1], [0, 0.1, 0.5, 0.3], [0, 0.4, 0.5, 0.6]], [[0, 0, 0, 1], [0, 0, 0.5, 0.25], [0.5, 0.25, 0, 0.5], [0, 0.5, 0.5, 1]], [[0.25, 0, 0.25, 1], [0.25, 0, 0, 0.3], [0.25, 0, 0.5, 0.3]], [[0, 0, 0, 1], [0.5, 0, 0.5, 1], [0, 0.35, 0.5, 0.65]], [[0.5, 0, 0, 0.35], [0, 0.35, 0.5, 0.65], [0.5, 0.65, 0, 1]], [[0.25, 0, 0, 0.3], [0.25, 0, 0.5, 0.3], [0, 0.3, 0.5, 1], [0.5, 0.3, 0, 1]]];
function runeTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d');
  x.strokeStyle = '#fff'; x.lineWidth = 7; x.lineCap = 'round';
  for (let i = 0; i < 4; i++) for (const [a, b, d, e] of RUNES[Math.floor(rnd() * RUNES.length)]) { x.beginPath(); x.moveTo(42 + a * 88, 14 + i * 61 + b * 46); x.lineTo(42 + d * 88, 14 + i * 61 + e * 46); x.stroke(); }
  return new THREE.CanvasTexture(c);
}
export const brilho = () => new THREE.MeshBasicMaterial({ map: runeTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });

export function gaivotas(sh, X0 = 0, Z0 = 0) { // bando sobre a praia: asas articuladas no vértice
  const P = [], C = [], add = (a, b, c, cor) => { for (const p of [a, b, c]) P.push(...p); for (let i = 0; i < 3; i++) C.push(...cor); }, br = [0.86, 0.87, 0.88], cz = [0.42, 0.45, 0.5], pr = [0.05, 0.05, 0.06];
  for (const s of [-1, 1]) { const q = [[0, 0.02, 0.14], [0.32, 0.06, 0.2], [0.68, 0.02, 0.06], [0, 0.02, -0.1], [0.32, 0.06, -0.02], [0.52, 0.03, -0.02]].map(([x, y, z]) => [x * s, y, z]); add(q[0], q[1], q[3], cz); add(q[1], q[4], q[3], cz); add(q[1], q[5], q[4], cz); add(q[1], q[2], q[5], pr); }
  const N1 = 7, an = [[0.33, 0.012], [0.27, 0.035], [0.14, 0.055], [-0.08, 0.05], [-0.22, 0.026], [-0.36, 0.05]]; for (let i = 0; i < an.length - 1; i++) for (let k = 0; k < N1; k++) { const f = (z, r, a) => [Math.cos(a) * r, Math.sin(a) * r * (i > 3 ? 0.25 : 0.85), z], a = k / N1 * 6.283, b = (k + 1) / N1 * 6.283, c = i ? br : [0.75, 0.5, 0.12]; add(f(an[i][0], an[i][1], a), f(an[i][0], an[i][1], b), f(an[i + 1][0], an[i + 1][1], a), c); add(f(an[i][0], an[i][1], b), f(an[i + 1][0], an[i + 1][1], b), f(an[i + 1][0], an[i + 1][1], a), c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); const n = 14, fase = new Float32Array(n), m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 });
  m.onBeforeCompile = (s) => { s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aF;uniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat pl=smoothstep(-.2,.5,sin(uTime*.35+aF*3.));float bt=sin(uTime*(9.+sin(aF)*1.5)+aF*7.)*pl;float ax=abs(position.x);transformed.y+=ax*(.12+bt*.75)-max(0.,ax-.32)*(.35-bt*.35);transformed.y-=bt*.03;'); }; m.customProgramCacheKey = () => 'gaivota';
  const o = new THREE.InstancedMesh(g, m, n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), um = new THREE.Vector3(1.25, 1.25, 1.25); for (let i = 0; i < n; i++) fase[i] = i * 1.7; g.setAttribute('aF', new THREE.InstancedBufferAttribute(fase, 1)); o.frustumCulled = false;
  return { o, quadro(t) { for (let i = 0; i < n; i++) { const R = 14 + (i * 7) % 23, w = (0.16 + (i % 5) * 0.022) * (i % 2 ? 1 : -1), a = t * w + i * 2.4, cx = X0 - 6 + (i % 4) * 9, cz = Z0 + sh + 8 - (i % 3) * 13; p.set(cx + Math.cos(a) * R, 13 + (i % 6) * 2.6 + Math.sin(t * 0.3 + i) * 1.6, cz + Math.sin(a) * R * 0.8); e.set(0, Math.atan2(-Math.sin(a) * w, Math.cos(a) * w * 0.8), w > 0 ? 0.35 : -0.35); M.compose(p, q.setFromEuler(e), um); o.setMatrixAt(i, M); } o.instanceMatrix.needsUpdate = true; } };
}

export function buildWorld(scene, cen, quality) {
  const out = { fires: [], runes: [] };
  const skyM = sky(), seaM = sea(), fio = fjords(); out.terras = ILHAS.map((I) => { const g = terrain(cen, I); g.visible = I === ILHAS[0]; scene.add(g); return g; }); scene.add(skyM, seaM, fio);
  out.sky = skyM; out.sea = seaM; out.fiordes = fio; out.floresta = null;
  out.seguir = (p) => { // mar e montanhas do horizonte acompanham quem viaja; ilha longe demais não é desenhada
    seaM.position.set(p.x, 0, p.z); const d = Math.hypot(p.x, p.z), k = Math.max(0, 1 - 230 / (d + 1e-3)); fio.position.set(p.x * k, 0, p.z * k); ILHAS.forEach((I, i) => { out.terras[i].visible = Math.hypot(p.x - I.x, p.z - I.z) < 1080; }); };
  let feita = 0; out.setGrass = (n) => { if (out.grass && n && n <= feita) { out.grass.geometry.instanceCount = Math.max(1, Math.round(n / 3.4)); return; } /* menos grama: só desenha menos, sem refazer */ feita = n; if (out.grass) { scene.remove(out.grass); out.grass.geometry.dispose(); } out.grass = n ? capim(cen, n) : null; if (n) scene.add(out.grass); };
  out.setGrass(quality.grass); const mata = out.mata = new THREE.Group(); scene.add(mata); const floresta = out.floresta = scatter(mata, cen), mato = out.mato = matagal(mata, cen, floresta); out.quadro = (p, f) => { mata.visible = Math.hypot(p.x, p.z) < 760; if (mata.visible) { floresta.quadro(p, f); mato.quadro(p, f); } };
  const put = (o, x, z, ry = 0, dy = 0) => { o.position.set(x, heightAt(x, z) + dy, z); o.rotation.y = ry; scene.add(o); return o; };
  const prop = (n, x, z, size, ry = rnd() * 6, r = size * 0.5) => { const o = obras.objeto(cen, n, n === 'barrel' || n === 'crate_A_big' || n === 'resource_lumber' ? size : 1); put(o, x, z, ry); if (r) addCircle(x, z, r); return o; };

  const fire = (x, z, big, lit) => {
    const R = big ? 1.5 : 0.95; put(obras.fogueira(cen, big), x, z); addCircle(x, z, R + 0.1);
    const f = { x, z, y: heightAt(x, z), big, lit }; out.fires.push(f); return f;
  };
  // vila
  const hs = [[20.5, 113, 1.75, 6.5], [-19, 121, 0.1, 5.5]];
  hs.forEach(([x, z, a, L], i) => { put(obras.casa(cen, L, i === 0 ? 'palha' : 'telha'), x, z, a); const b = { x, z, a, w: L, d: 3.1 }; boxes.push(b); sombra(x, z, 0, 0.8, b); });
  out.home = fire(0, 111, false, true);
  prop('tent', 12.5, 91, 3.4, 2.2, 1.7); prop('weaponrack', 7, 104.5, 1.6, 0.2); prop('resource_lumber', -8, 109, 1.3, 1.2); prop('resource_lumber', -8.6, 111.2, 1.1, 0.4);
  [[8, 94, 1.1], [13, 119, 1], [-12, 116, 1.1], [10, 87, 1.1]].forEach(([x, z, s]) => prop('barrel', x, z, s));
  [[9.2, 93.5, 1.1], [14.5, 118, 1], [-13.4, 115.4, 1.1]].forEach(([x, z, s]) => prop('crate_A_big', x, z, s));
  for (const [x, z] of [[-3.4, 134], [3.4, 134], [-3.4, 90], [3.4, 90]]) { // postes com tocha
    put(obras.tocha(cen), x, z); addCircle(x, z, 0.2);
    out.fires.push({ x, z, y: heightAt(x, z) + 2.7, torch: true, lit: true });
  }
  const pal = [];
  for (let a = 0, k = 0; a < 6.283; a += 0.0082, k++) { // paliçada, aberta nas estradas
    const x = V.x + Math.cos(a) * 47 + rr(-0.05, 0.05), z = V.z + Math.sin(a) * 47 + rr(-0.05, 0.05), h = heightAt(x, z);
    if (dirtAt(x, z) > 0.12 || h < 1.2 || dirtAt(x + 1, z) > 0.3 || dirtAt(x - 1, z) > 0.3) continue;
    pal.push([x, h, z, rr(2.35, 2.95), rr(0.165, 0.2)]); if (k % 4 === 0) { addCircle(x, z, 0.75); sombra(x, z, 1.6, 0.35); }
  }
  scene.add(obras.palicada(cen, pal));
  // barco encalhado
  let sz = shore; while (heightAt(-11, sz) > -0.35 && sz < 235) sz += 0.5;
  out.ship = obras.barco(cen); out.ship.position.set(-11, -0.35, sz + 3); out.ship.rotation.set(0.05, 1.25, 0, 'YXZ'); scene.add(out.ship);
  for (let i = -6; i <= 6; i += 2) addCircle(-11 + Math.cos(1.25) * i, sz + 3 - Math.sin(1.25) * i, 1.7);
  prop('crate_A_big', 6, shore - 4, 1); prop('barrel', 7.1, shore - 5, 1);
  // fogueiras rúnicas
  out.pyres = SITES.pyres.map((s, i) => {
    const f = fire(s.x, s.z, true, false); f.index = i; f.runes = [];
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283 + 0.6 + i, x = s.x + Math.cos(a) * 8.4, z = s.z + Math.sin(a) * 8.4; const r = obras.pedraRunica(cen, rr(2.4, 3.3), brilho()); put(r, x, z, Math.atan2(s.x - x, s.z - z)); addCircle(x, z, 0.7); f.runes.push(r.userData.glow); }
    return f;
  });
  // túmulo do Jarl: círculo de pedras
  out.barrow = [];
  for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283 + 0.26, x = W.x + Math.cos(a) * 17, z = W.z + Math.sin(a) * 17; if (dirtAt(x, z) > 0.6) continue; const r = obras.pedraRunica(cen, rr(3.6, 5), brilho()); r.scale.setScalar(1.25); put(r, x, z, Math.atan2(W.x - x, W.z - z)); addCircle(x, z, 0.9); out.barrow.push(r.userData.glow); }
  // estilhaços de barco no túmulo e bandeiras
  for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283, x = W.x + Math.cos(a) * 12.5, z = W.z + Math.sin(a) * 12.5; put(obras.costela(cen, rr(2.6, 3.8)), x, z, -a - Math.PI / 2, 0.3); addCircle(x, z, 0.2); }
  // lugares de trabalho dos moradores (depois de tudo, para não mudar o sorteio do resto do mapa)
  const L = out.lugares = { casas: hs.map(([x, z, a, l]) => ({ x: x + Math.cos(a) * (l + 1.5), z: z - Math.sin(a) * (l + 1.5), yaw: Math.atan2(-Math.cos(a), Math.sin(a)) })), salas: hs.map(([x, z, a, L]) => ({ x, z, a, L })), bancos: [], praia: [2.6, shore - 1.2] };
  put(of.cepo(cen), -6.4, 105.6, 0.4); addCircle(-6.4, 105.6, 0.34);
  put(of.banca(cen), 9.6, 99.2, Math.PI / 2); boxes.push({ x: 9.4, z: 99.2, a: Math.PI / 2, w: 1.25, d: 0.5, baixo: 2.4 }); put(of.varal(cen), -12.5, 127, 0.5); boxes.push({ x: -12.5, z: 127, a: 0.5, w: 1.4, d: 0.35 });
  for (const g of [38, 142, 218, 322]) { const a = g / 57.3, x = Math.cos(a) * 2.85, z = 111 + Math.sin(a) * 2.85, ry = Math.atan2(-x, 111 - z); put(of.banco(cen), x, z, ry); for (const e of [-0.62, -0.2, 0.2, 0.62]) addCircle(x + Math.cos(ry) * e, z - Math.sin(ry) * e, 0.22); for (const e of [-0.4, 0.4]) L.bancos.push({ x: x + Math.cos(ry) * e, z: z - Math.sin(ry) * e, yaw: ry }); }
  out.fumos = hs.map(([x, z, a, l], i) => ({ x: x + Math.cos(a) * l * 0.2, z: z - Math.sin(a) * l * 0.2, y: heightAt(x, z) + 5.6, q: 0.5, v: 6.5, s: 0.7, a: 0.17 }));
  out.gaivotas = gaivotas(shore); scene.add(out.gaivotas.o);
  out.quadro(new THREE.Vector3(START.x, 3, START.z), true); return out;
}

// ---------- luz: do entardecer dourado à noite de aurora ----------
const K = [
  { sun: [-0.8, 0.5, 0.12], sc: '#ffd9ac', si: 4.4, hs: '#a6bcd6', hg: '#6a5a45', hi: 2.25, zen: '#3f7cc0', hor: '#c9c6bd', glow: '#ff9d4a', night: 0, au: 0, fog: 0.0047 },
  { sun: [-0.85, 0.3, -0.15], sc: '#ffb36e', si: 4.4, hs: '#9ba6c4', hg: '#69523f', hi: 2.15, zen: '#34568f', hor: '#d3a88a', glow: '#ff7a2e', night: 0.05, au: 0, fog: 0.0053 },
  { sun: [-0.8, 0.13, -0.52], sc: '#ff7f45', si: 3.4, hs: '#7c81b4', hg: '#4d3c44', hi: 2.0, zen: '#232f66', hor: '#a4677a', glow: '#ff5520', night: 0.45, au: 0.15, fog: 0.006 },
  { sun: [-0.35, 0.62, 0.45], sc: '#a9c4ff', si: 3.3, hs: '#6f90cc', hg: '#33474f', hi: 3.0, zen: '#0a1633', hor: '#27506a', glow: '#12303f', night: 1, au: 1, fog: 0.0062 },
].map((k) => ({ ...k, sun: new THREE.Vector3(...k.sun).normalize(), ...Object.fromEntries(['sc', 'hs', 'hg', 'zen', 'hor', 'glow'].map((n) => [n, new THREE.Color(k[n])])) }));
export const ar = { nevoa: 1 }; // em mar aberto o ar fica mais limpo, para enxergar os outros reinos
export function setTime(t, sun, hemi, scene) {
  t = clamp(t, 0, 3); const i = Math.min(2, Math.floor(t)), f = t - i, a = K[i], b = K[i + 1], m = (n) => lerp(a[n], b[n], f);
  U.uSun.value.lerpVectors(a.sun, b.sun, f).normalize(); U.uZen.value.lerpColors(a.zen, b.zen, f); U.uHor.value.lerpColors(a.hor, b.hor, f); U.uGlow.value.lerpColors(a.glow, b.glow, f);
  sun.color.lerpColors(a.sc, b.sc, f); sun.intensity = m('si') * (i === 2 ? 1 - Math.sin(f * Math.PI) * 0.6 : 1); U.uSunCol.value.copy(sun.color).multiplyScalar(sun.intensity / 3.2);
  hemi.color.lerpColors(a.hs, b.hs, f); hemi.groundColor.lerpColors(a.hg, b.hg, f); hemi.intensity = m('hi'); if (scene.environmentIntensity !== undefined) scene.environmentIntensity = 1;
  U.uManha.value = 1 - smooth(0.3, 1, t); U.uNight.value = m('night'); U.uAurora.value = m('au'); U.uFogD.value = scene.fog.density = m('fog') * ar.nevoa; scene.fog.color.copy(U.uHor.value);
}
