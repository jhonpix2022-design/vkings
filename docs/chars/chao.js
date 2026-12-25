// Pés no chão: em ladeira ou degrau, desce o quadril e dobra cada perna até a sola encostar. Quem cai acompanha a inclinação do terreno.
import * as THREE from 'three';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), CIMA = new THREE.Vector3(0, 1, 0), LIM = 0.34, lim = (v, a, b) => Math.max(a, Math.min(b, v));
const H = V(), K = V(), A = V(), T = V(), u = V(), n = V(), k1 = V(), a1 = V(), b1 = V(), N = V(), q1 = Q(), q2 = Q(), q3 = Q(), m = new THREE.Matrix4();
export class Chao {
  constructor(p) { this.p = p; this.salvos = []; this.k = 0; this.d = [0, 0]; const r = p.rig.mapa; this.quadril = r.get('hips'); this.pernas = ['L', 'R'].map((l) => [r.get('upperLeg' + l), r.get('lowerLeg' + l), r.get('foot' + l)]); this.ok = this.quadril && this.pernas.flat().every(Boolean); this.pe = 0; this.queda = 0; }
  antes() { for (const [o, q, v] of this.salvos) { o.quaternion.copy(q); if (v) o.position.copy(v); } this.salvos.length = 0; }
  meio(pos, s, c) { this.quadril.getWorldPosition(T); return (T.x - pos.x) * s + (T.z - pos.z) * c; }
  normal(x, z) { const f = this.p.sis.solo; return N.set(f(x - 0.3, z) - f(x + 0.3, z), 0.6, f(x, z - 0.3) - f(x, z + 0.3)).normalize(); }
  girar(o, dq) { o.parent.getWorldQuaternion(q2); q3.copy(q2).invert().multiply(dq).multiply(q2); o.quaternion.premultiply(q3); }
  depois(dt, pos, yaw, modo) { // modo: 'pe', 'chao' (caído) ou nada
    const { p } = this, f = p.sis.solo; if (!this.ok || !f) return;
    if (modo === 'chao') { // o corpo inteiro assenta no terreno: mede a inclinação dos pés à cabeça e de lado a lado
      if (!this.queda) this.parado = 0; this.queda = Math.min(1, this.queda + dt * 1.6); this.k = 0; if ((this.parado += dt) > 2.5) return; /* já assentou */ const s = Math.sin(yaw), c = Math.cos(yaw), M = lim(this.meio(pos, s, c), -1.2, 1.2), g = (l, z) => f(pos.x + c * l + s * z, pos.z - s * l + c * z), h0 = g(0, M), no = Math.abs(h0 - pos.y) > 0.9, h = no ? pos.y : h0, a = no ? 0 : lim((g(0, M + 0.6) - g(0, M - 0.6)) / 1.2, -0.75, 0.75), b = no ? 0 : lim((g(0.35, M) - g(-0.35, M)) / 0.7, -0.75, 0.75);
      N.set(-b, 1, -a).normalize(); q1.setFromUnitVectors(CIMA, N); p.dentro.quaternion.setFromAxisAngle(CIMA, p.rig.giro).premultiply(q2.identity().slerp(q1, this.queda)); p.dentro.position.y = (this.y0 ??= p.dentro.position.y) + lim(Math.max(h, no ? h : (g(0, M + 0.6) + g(0, M - 0.6)) / 2 - 0.04) - pos.y - a * M, -0.6, 0.6) * this.queda / (p.raiz.getWorldScale(T).y || 1); return;
    }
    if (this.queda) { this.queda = 0; p.dentro.quaternion.setFromAxisAngle(CIMA, p.rig.giro); p.dentro.position.y = this.y0; }
    const on = modo === 'pe' && Math.abs(pos.y - f(pos.x, pos.z)) < 0.3; this.k += ((on ? 1 : 0) - this.k) * (1 - Math.exp(-dt * 12)); if (this.k < 0.02) { this.d[0] = this.d[1] = 0; return; }
    const s = 1 - Math.exp(-dt * 16), P = this.pernas; for (let i = 0; i < 2; i++) { P[i][2].getWorldPosition(A); this.d[i] += (lim(f(A.x, A.z) - pos.y, -LIM, LIM) - this.d[i]) * s; }
    const d0 = this.d[0] * this.k, d1 = this.d[1] * this.k; if (Math.max(Math.abs(d0), Math.abs(d1)) < 0.012) return;
    const desce = Math.min(d0, d1, 0), hq = this.quadril; this.salvos.push([hq, hq.quaternion.clone(), hq.position.clone()]); m.copy(hq.parent.matrixWorld).invert(); T.set(0, 0, 0).applyMatrix4(m); u.set(0, desce, 0).applyMatrix4(m).sub(T); hq.position.add(u);
    for (let i = 0; i < 2; i++) {
      const [c, j, pe] = P[i], sobe = (i ? d1 : d0) - desce; c.getWorldPosition(H); j.getWorldPosition(K); pe.getWorldPosition(A); const la = H.distanceTo(K), lb = K.distanceTo(A); T.copy(A).y += sobe; u.subVectors(T, H); const dist = lim(u.length(), Math.abs(la - lb) + 0.01, (la + lb) * 0.999); u.normalize();
      this.salvos.push([c, c.quaternion.clone()], [j, j.quaternion.clone()], [pe, pe.quaternion.clone()]); pe.getWorldQuaternion(q1); const qp = q1.clone();
      k1.subVectors(K, H); a1.subVectors(A, K); n.crossVectors(k1, a1); b1.set(Math.cos(yaw), 0, -Math.sin(yaw)); if (n.length() < la * lb * 0.06 || n.dot(b1) < 0) n.copy(b1); n.addScaledVector(u, -n.dot(u)).normalize(); // o joelho dobra sempre para a frente
      const ang = Math.acos(lim((la * la + dist * dist - lb * lb) / (2 * la * dist), -1, 1)); b1.copy(u).applyQuaternion(q1.setFromAxisAngle(n, -ang)); this.girar(c, q1.setFromUnitVectors(k1.normalize(), b1));
      j.getWorldPosition(K); pe.getWorldPosition(A); T.copy(H).addScaledVector(u, dist); this.girar(j, q1.setFromUnitVectors(a1.subVectors(A, K).normalize(), b1.subVectors(T, K).normalize()));
      const alto = A.y - pos.y - (i ? d1 : d0), w = this.k * 0.85 * lim(1 - (alto - p.altura * 0.075) / 0.14, 0, 1); this.normal(T.x, T.z); q1.identity().slerp(q3.setFromUnitVectors(CIMA, N), N.y > 0.7 ? w : 0).multiply(qp); pe.parent.getWorldQuaternion(q2); pe.quaternion.copy(q2.invert().multiply(q1)); // a sola acompanha o terreno
    }
  }
}
