// Rosto e olhar: boca que fala, piscadas, humor e cabeça que acompanha alguém. Roda por cima de qualquer animação.
import * as THREE from 'three'; import { previa } from './previa.js';

const NP = 4, REG = 6 + NP * 3, CEL = 0.006; // boca, piscar, sorriso, testa
const casa = (x, y, z) => ((x + 65536) * 131072 + y + 65536) * 131072 + z + 65536; // número no lugar de texto: a busca do rosto fica várias vezes mais rápida
let rostos = null, pronto = null; const geos = new WeakMap();
export function carregarRostos(at) { return pronto ||= (async () => { try { const u = at.base + 'rostos.bin', busca = async () => { const r = await fetch(u); if (!r.ok) throw 0; return r.arrayBuffer(); }, b = await (previa(u)?.catch(busca) || busca()), n = new DataView(b).getUint32(0, true); rostos = { ix: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), v: new DataView(b, 4 + n), g: new Map() }; } catch { console.warn('Sem personagens/pronto/rostos.bin: os rostos ficam parados.'); } })(); }
function grade(nome) { // pontos do rosto numa grade, para achar o vizinho rápido
  let g = rostos.g.get(nome); if (g) return g; const [ini, n] = rostos.ix[nome], P = new Float32Array(n * 3), D = new Float32Array(n * NP * 3), h = new Map(), v = rostos.v;
  for (let i = 0; i < n; i++) { const o = (ini + i) * REG; for (let k = 0; k < 3; k++) P[i * 3 + k] = v.getInt16(o + k * 2, true) * 1e-5; for (let k = 0; k < NP * 3; k++) D[i * NP * 3 + k] = v.getInt8(o + 6 + k) / 5000; const c = casa(Math.floor(P[i * 3] / CEL), Math.floor(P[i * 3 + 1] / CEL), Math.floor(P[i * 3 + 2] / CEL)); (h.get(c) || h.set(c, []).get(c)).push(i); }
  rostos.g.set(nome, g = { n, P, D, h }); return g;
}
const fila = []; // rostos à espera: cada um é preparado em pedaços, sem segurar o quadro
export function esculpir(ms = 1.2) { const t0 = performance.now(); while (fila.length) { const f = fila[0]; if (f.it.next().done) fila.shift(); if (performance.now() - t0 > ms) return; } }
function moldar(geo, inv, nome, pelo) { // geometria irmã com os alvos de expressão; os atributos originais são compartilhados. undefined: ainda em preparo
  const m = geos.get(geo) || geos.set(geo, new Map()).get(geo); if (m.has(nome)) return m.get(nome); m.set(nome, undefined); fila.push({ it: talhar(m, geo, inv, nome, pelo) });
}
function* talhar(m, geo, inv, nome, pelo) {
  const nova = !rostos.g.has(nome), G = grade(nome); if (nova) yield; const a = geo.attributes.position, n = a.count, T = Array.from({ length: NP }, () => new Float32Array(n * 3)), v = new THREE.Vector3(), d = new THREE.Vector3(), volta = new THREE.Matrix3().setFromMatrix4(inv).invert(), { P, D } = G, Q = new Float64Array(4), K = new Int32Array(4), W = new Float64Array(4); let achou = 0, conta = 0;
  for (let i = 0; i < n; i++) {
    if ((conta += pelo ? G.n / 5 : 60) > 60000) { conta = 0; yield; } v.fromBufferAttribute(a, i).applyMatrix4(inv); let c = 0;
    if (pelo) { Q.fill(Infinity); for (let k = 0; k < G.n; k += 5) { const x = P[k * 3] - v.x, y = P[k * 3 + 1] - v.y, z = P[k * 3 + 2] - v.z, q = x * x + y * y + z * z; if (q < Q[3]) { let e = 3; while (e > 0 && Q[e - 1] > q) { Q[e] = Q[e - 1]; K[e] = K[e - 1]; e--; } Q[e] = q; K[e] = k; if (c < 4) c++; } } }
    else { const cx = Math.floor(v.x / CEL), cy = Math.floor(v.y / CEL), cz = Math.floor(v.z / CEL); let md = 9e-6, mi = -1; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) { const l = G.h.get(casa(cx + x, cy + y, cz + z)); if (l) for (const k of l) { const q = (P[k * 3] - v.x) ** 2 + (P[k * 3 + 1] - v.y) ** 2 + (P[k * 3 + 2] - v.z) ** 2; if (q < md) { md = q; mi = k; } } } if (mi >= 0) { c = 1; Q[0] = 0; K[0] = mi; } }
    if (!c) continue; achou++; let s = 0; for (let e = 0; e < c; e++) s += W[e] = 1 / (Q[e] + 1e-6);
    for (let t = 0; t < NP; t++) { if (pelo && t === 1) continue; d.set(0, 0, 0); for (let e = 0; e < c; e++) { const o = (K[e] * NP + t) * 3, w = W[e]; d.x += D[o] * w; d.y += D[o + 1] * w; d.z += D[o + 2] * w; } d.multiplyScalar(1 / s).applyMatrix3(volta).toArray(T[t], i * 3); }
  }
  let r = null; if (achou) { r = new THREE.BufferGeometry(); for (const [k, x] of Object.entries(geo.attributes)) r.setAttribute(k, x); r.setIndex(geo.index); r.groups = geo.groups; r.boundingBox = geo.boundingBox; r.boundingSphere = geo.boundingSphere; r.morphTargetsRelative = true; r.morphAttributes.position = T.map((x) => new THREE.BufferAttribute(x, 3)); }
  m.set(nome, r);
}

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), va = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const PARTES = [['chest', 0.22, 0.1], ['neck', 0.33, 0.35], ['head', 0.45, 0.55]];
export class Vida {
  constructor(p) { this.p = p; this.yaw = this.pitch = 0; this.pisca = Math.random() * 3; this.fecho = 0; this.f = [0, 0, 0, 0]; this.humor = 0; this.fala = 0; this.t = Math.random() * 50; this.salvos = []; this.alvo = null; this.sim = 0; this.nao = 0; this.vaga = 0; this.vy = 0; this.vp = 0; this.feitas = new WeakSet(); }
  antes() { this.p.chao.antes(); for (const [o, q] of this.salvos) o.quaternion.copy(q); this.salvos.length = 0; } // devolve os ossos ao que a animação escreveu
  depois(dt, yawCorpo, pos, perto) {
    this.t += dt; const { rig } = this.p; let y = 0, x = 0;
    if (this.alvo) { const dx = this.alvo.x - pos.x, dz = this.alvo.z - pos.z; y = Math.atan2(dx, dz) - yawCorpo; y = Math.atan2(Math.sin(y), Math.cos(y)); x = Math.atan2(pos.y + this.p.altura * 0.92 * (this.baixo || 1) - this.alvo.y, Math.hypot(dx, dz)); if (Math.abs(y) > 2) y = x = 0; y = THREE.MathUtils.clamp(y, -1.25, 1.25); x = THREE.MathUtils.clamp(x, -0.5, 0.6); }
    else { if (this.t > this.vaga) { this.vaga = this.t + 1.5 + Math.random() * 4; const k = Math.random() < 0.45 ? 0 : 1; this.vy = (Math.random() - 0.5) * 1.1 * k; this.vp = (Math.random() - 0.4) * 0.22 * k; } y = this.vy; x = this.vp; } // sem alvo, os olhos passeiam
    const k = 1 - Math.exp(-dt * (this.alvo ? 6 : 2.6)); this.yaw += (y - this.yaw) * k; this.pitch += (x - this.pitch) * k;
    this.sim = Math.max(0, this.sim - dt); this.nao = Math.max(0, this.nao - dt); const falando = this.fala > 0, bal = falando ? Math.sin(this.t * 5.3) * 0.035 + Math.sin(this.t * 2.1) * 0.03 : 0;
    const P = this.pitch + bal + (this.sim ? Math.sin(this.sim * 11) * 0.16 * Math.min(1, this.sim * 2) : 0), G = this.yaw + (this.nao ? Math.sin(this.nao * 10) * 0.28 * Math.min(1, this.nao * 2) : 0) + (falando ? Math.sin(this.t * 1.7) * 0.05 : 0), res = Math.sin(this.t * 1.5) * 0.012;
    qc.setFromAxisAngle(Y, rig.giro + yawCorpo); va.copy(X).applyQuaternion(qc.setFromAxisAngle(Y, yawCorpo + this.yaw)); const lado = va.clone(), frente = Z.clone().applyQuaternion(qc);
    for (const [n, ky, kp] of PARTES) { const o = rig.mapa.get(n); if (!o) continue; this.salvos.push([o, o.quaternion.clone()]); o.parent.getWorldQuaternion(qa); qb.setFromAxisAngle(Y, G * ky).multiply(qc.setFromAxisAngle(lado, P * kp + (n === 'chest' ? res : -res))); if (n === 'head') qb.multiply(qc.setFromAxisAngle(frente, Math.sin(this.t * 0.6) * 0.03 + bal * 0.6)); o.quaternion.premultiply(qa.clone().invert().multiply(qb).multiply(qa)); } // gira no espaço do mundo, em volta do pescoço
    this.p.chao.depois(dt, pos, yawCorpo, this.modo); if (perto) this.rosto(dt);
  }
  rosto(dt) {
    if (!rostos) return; const { p } = this, nome = p.pecas.get('rosto')?.nome; if (!nome || !rostos.ix[nome]) return;
    this.fala = Math.max(0, this.fala - dt); this.pisca -= dt; if (this.pisca < 0) { this.pisca = Math.random() < 0.15 ? 0.25 : 1.6 + Math.random() * 4; this.fecho = 1; } this.fecho = Math.max(0, this.fecho - dt * 6.5);
    const s = this.t * 1, sil = Math.max(0, Math.sin(s * 17) * 0.45 + Math.sin(s * 11.3 + 1) * 0.35 + Math.sin(s * 6.1) * 0.3), boca = this.fala > 0 ? (0.08 + sil * 0.62) * Math.min(1, this.fala * 5) : this.grito || 0;
    const q = [boca, this.dorme ? 1 : Math.sin(Math.min(1, this.fecho) * Math.PI), this.humor < -0.1 ? 0 : Math.max(0.16, this.humor), (this.humor < -0.1 ? -this.humor : -0.4) + (this.fala > 0 ? Math.sin(s * 2.7) * 0.25 : 0)], v = [22, 60, 4, 4]; for (let i = 0; i < 4; i++) this.f[i] += (q[i] - this.f[i]) * (1 - Math.exp(-dt * v[i]));
    for (const m of p.malhas) { if (!m.visible || m.userData.n > 1) continue; const { slot } = m.userData; if ((slot !== 'rosto' && slot !== 'barba') || /olhos/.test(m.name)) continue;
      if (!this.feitas.has(m)) { if (!m.isSkinnedMesh) { this.feitas.add(m); continue; } const sk = m.skeleton, i = sk.bones.indexOf(p.rig.mapa.get('head')); if (i < 0) { this.feitas.add(m); continue; } const g = moldar(m.geometry, sk.boneInverses[i].clone().multiply(m.bindMatrix), nome, slot === 'barba'); if (g === undefined) continue; this.feitas.add(m); if (!g) continue; m.geometry = g; m.updateMorphTargets(); m.material = p.sis.mat.variante(m.material, 'm'); }
      const w = m.morphTargetInfluences; if (w) for (let i = 0; i < 4; i++) w[i] = this.f[i]; }
  }
}
