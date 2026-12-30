// Animações humanoides: um único acervo serve a qualquer esqueleto reconhecido (retarget em tempo de carga, com cache).
import * as THREE from 'three';
import { mapear, DEDO, acaoDoNome } from './ossos.js'; import { folga } from './fusao.js';
import { ACOES_VIDA, VIDA_UMA_VEZ, criarGestos } from './gestos.js';

const M1 = '1H_Melee_Attack_', M2 = '2H_Melee_Attack_', RA = '2H_Ranged_';
const COMUM = { parado: 'G_Parado', caminhada: 'G_Anda', corrida: 'G_Corre', defesa: 'Blocking', esquiva: 'Dodge_Forward', morte: 'Death_A', interacao: 'Interact', dano: 'Hit_A', ataque1: 'Unarmed_Melee_Attack_Kick', ataque2: 'Interact', ataque3: 'Throw', ...ACOES_VIDA };
// Clipes do acervo base por estilo de luta. Arquivos em animacoes/<estilo>/<acao>.glb têm preferência.
const ARMADO = { parado: 'G_ParadoArma', caminhada: 'G_AndaArma', corrida: 'G_CorreArma' };
export const ESTILOS = {
  desarmado: COMUM,
  espada: { ...COMUM, ...ARMADO, ataque1: M1 + 'Slice_Diagonal', ataque2: M1 + 'Slice_Horizontal', ataque3: M1 + 'Stab' },
  machado: { ...COMUM, ...ARMADO, ataque1: M1 + 'Chop', ataque2: M1 + 'Slice_Diagonal', ataque3: M2 + 'Chop' },
  lanca: { ...COMUM, ...ARMADO, parado: 'G_ParadoLanca', ataque1: M2 + 'Stab', ataque2: M1 + 'Stab', ataque3: M2 + 'Slice', defesa: 'Block' },
  arco: { ...COMUM, mira: 'G_ArcoMira', puxa: 'G_ArcoPuxa', ataque1: 'G_ArcoSolta', ataque2: RA + 'Shooting', ataque3: 'Unarmed_Melee_Attack_Kick', recarga: RA + 'Reload', esquiva: 'Dodge_Backward' },
  cajado: { ...COMUM, ataque1: 'Spellcast_Shoot', ataque2: 'Spellcast_Raise', ataque3: 'Spellcast_Long' },
};
for (const e of ['espada', 'machado', 'lanca']) ESTILOS[e + '_l'] = { ...ESTILOS[e], parado: COMUM.parado, caminhada: COMUM.caminhada, corrida: COMUM.corrida }; // com as armas guardadas
export const ACOES = ['parado', 'caminhada', 'corrida', 'ataque1', 'ataque2', 'ataque3', 'defesa', 'esquiva', 'morte', 'interacao', 'dano', 'mira', 'recarga'];
export const UMA_VEZ = new Set(['puxa', 'ataque1', 'ataque2', 'ataque3', 'esquiva', 'morte', 'interacao', 'dano', 'recarga', ...VIDA_UMA_VEZ]);

const BAIXO = new THREE.Vector3(0, -1, 0), Q = () => new THREE.Quaternion(), V = () => new THREE.Vector3();
const PAR = [['upperArmL', 'lowerArmL'], ['lowerArmL', 'handL'], ['upperArmR', 'lowerArmR'], ['lowerArmR', 'handR'], ['upperLegL', 'lowerLegL'], ['lowerLegL', 'footL'], ['upperLegR', 'lowerLegR'], ['lowerLegR', 'footR']];
const nosDe = (r) => { const l = []; r.traverse((o) => { if (!o.isMesh || o.isBone) l.push(o); }); return l; };

// Pose de repouso de um esqueleto, no espaço da raiz e virada para +Z
export class Rig {
  constructor(raiz) {
    this.raiz = raiz; const nos = nosDe(raiz); this.nos = nos; this.mapa = mapear(nos); this.canon = new Map([...this.mapa].map(([c, o]) => [o, c]));
    const a = this.mapa.get('upperLegL') || this.mapa.get('upperArmL'), b = this.mapa.get('upperLegR') || this.mapa.get('upperArmR'); raiz.updateWorldMatrix(true, true); this.inv = raiz.matrixWorld.clone().invert();
    const p = (o) => V().setFromMatrixPosition(o.matrixWorld).applyMatrix4(this.inv); const d = a && b ? p(a).sub(p(b)) : V().set(1, 0, 0); this.giro = Math.atan2(d.z, d.x);
    const hq = this.mapa.get('hips'); this.paiQuadril = this.inv.clone(); if (hq) this.paiQuadril.multiply(hq.parent.matrixWorld); // guardado em repouso: não muda quando o personagem é posicionado
    this.vira = Q().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.giro); this.local = new Map(); this.mundo = new Map(); this.pos = new Map();
    const giraM = new THREE.Matrix4().makeRotationFromQuaternion(this.vira).multiply(this.inv), t = V(), s = V();
    for (const o of nos) { this.local.set(o, o.quaternion.clone()); const q = Q(), m = giraM.clone().multiply(o.matrixWorld); m.decompose(t, q, s); this.mundo.set(o, q); this.pos.set(o, t.clone()); }
    this.assinatura = [...this.mapa].map(([c, o]) => `${c}:${o.name}:${[...this.mundo.get(o).toArray(), ...this.pos.get(o).toArray()].map((n) => n.toFixed(3)).join()}`).join('|');
  }
}
Rig.prototype.dedos = function (L) { // nós que definem o plano da mão, quando o modelo tem dedos
  const mao = this.mapa.get('hand' + L); if (!mao) return null; let i = null, m = null; mao.traverse((o) => { if (!i && /index/i.test(o.name)) i = o; if (!m && /middle/i.test(o.name)) m = o; }); return i && m && this.pos.has(i) && this.pos.has(m) ? { mao: this.pos.get(mao), i: this.pos.get(i), m: this.pos.get(m) } : null;
};
Rig.prototype.palma = function (L, base) { // rotação que leva a mão em repouso para a pose em T com a palma para baixo, e o centro da empunhadura
  const d = this.dedos(L); if (!d) return null; const X = base.pos.get(base.mapa.get('hand' + L)).clone().sub(base.pos.get(base.mapa.get('lowerArm' + L))).normalize(), quadro = (f, l) => { const a = f.clone().normalize(), b = l.clone().addScaledVector(a, -l.dot(a)).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, b, a.clone().cross(b))); };
  const f = d.m.clone().sub(d.mao), q = quadro(X, new THREE.Vector3(0, 0, 1)).multiply(quadro(f, d.i.clone().sub(d.m)).invert()), n = new THREE.Vector3(0, -1, 0).applyQuaternion(q.clone().invert()); return { q, eixo: X, centro: f.clone().multiplyScalar(0.86).addScaledVector(n, f.length() * 0.3) };
};
// Queda: os clipes do acervo são de bonecos gordinhos e deixavam o corpo no ar. Aqui o tronco e os membros deitam e o corpo encosta no chão, quadro a quadro.
const SEG = new Map([['hips', 'spine'], ['spine', 'chest'], ['chest', 'neck'], ...PAR]), GROSSO = { hips: 0.085, chest: 0.075, spine: 0.055, head: 0.072, footL: 0.05, footR: 0.05, lowerLegL: 0.08, lowerLegR: 0.08, handL: 0.022, handR: 0.022, lowerArmL: 0.048, lowerArmR: 0.048, upperArmL: 0.07, upperArmR: 0.07 }; // meia espessura do corpo em cada osso, em relação à altura
// Como o corpo termina: frente para cima, cabeça em -z, pés em +z, esquerda em +x. Tronco: giros [x, y, z]. Membros: rumo no chão [x, z], quanto a ponta fica acima do chão (em alturas do corpo) e giro em torno do osso. Pés: quanto tombam para fora e quanto esticam.
const DEITADO = Q().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const POSE = {
  costas: { hips: [0, 0, 0.05], spine: [0.03, 0, 0], chest: [0.02, 0.04, -0.05], neck: [-0.04, 0, -0.25], head: [0.02, 0.08, -0.6],
    upperLegL: [0.16, 1, 0.01, -0.35], lowerLegL: [0.1, 1, 0, -0.5], footL: [0.85, 0.55], upperLegR: [-0.5, 0.86, 0.02, 0.75], lowerLegR: [0.22, 0.97, 0, 0.85], footR: [1.05, 0.7],
    upperArmL: [0.78, 0.62, 0, 0], lowerArmL: [0.9, 0.42, 0, 0], handL: [0.85, 0.5, 0, 0], upperArmR: [-0.86, 0.42, 0, 0], lowerArmR: [-0.62, -0.78, 0, 0], handR: [-0.45, -0.88, 0, 0] },
  lado: { hips: [0, 0, -0.62], spine: [0, 0, -0.5], chest: [0.03, 0, -0.4], neck: [0, 0.06, -0.6], head: [0.02, 0.1, -0.95],
    upperLegL: [0.42, 0.9, 0, -0.75], lowerLegL: [-0.38, 0.92, 0, -0.95], footL: [1.15, 0.6], upperLegR: [0.3, 0.95, 0.07, -0.45], lowerLegR: [0.1, 0.98, 0.02, -0.6], footR: [-0.75, 0.6],
    upperArmL: [0.9, 0.05, 0, 0], lowerArmL: [0.55, -0.83, 0, 0], handL: [0.4, -0.9, 0, 0], upperArmR: [-0.3, 0.95, 0.09, 0], lowerArmR: [0.72, 0.62, 0.13, 0], handR: [0.9, 0.4, 0.1, 0] },
};
class Queda {
  constructor(rig) { this.rig = rig; this.H = (rig.pos.get(rig.mapa.get('head'))?.y || 1) / 0.88; this.f = new Map(); for (const [a, b] of SEG) { const o = rig.mapa.get(a), c = rig.mapa.get(b); if (o && c && o !== c) this.f.set(o, { v: rig.pos.get(c).clone().sub(rig.pos.get(o)).normalize().applyQuaternion(rig.mundo.get(o).clone().invert()), col: !/L$|R$/.test(a) }); } }
  preparar(nome) { // calcula a pose final deste corpo: cada junta apoiada na altura da própria espessura
    const { rig, H } = this, e = new THREE.Euler(), pose = Object.entries(POSE[/^Death_A/.test(nome) ? 'costas' : 'lado']), F = this.fim = new Map(), hq = rig.mapa.get('hips'), W = new Map(), P = new Map(), g = (c) => (GROSSO[c] || 0.05) * H;
    const andar = () => { for (const o of rig.nos) { const f = F.get(o), pw = W.get(o.parent); W.set(o, f || (pw ? pw.clone().multiply(rig.mundo.get(o.parent).clone().invert().multiply(rig.mundo.get(o))) : DEITADO.clone().multiply(rig.mundo.get(o)))); P.set(o, o === hq || !P.has(o.parent) ? V() : rig.pos.get(o).clone().sub(rig.pos.get(o.parent)).applyQuaternion(rig.mundo.get(o.parent).clone().invert()).applyQuaternion(W.get(o.parent)).add(P.get(o.parent))); } };
    for (const [c, v] of pose) { const o = rig.mapa.get(c); if (o && v.length === 3) F.set(o, Q().setFromEuler(e.set(...v)).multiply(DEITADO).multiply(rig.mundo.get(o))); } andar(); let chao = 1e9; for (const c of ['hips', 'spine', 'chest']) { const o = rig.mapa.get(c); if (o) chao = Math.min(chao, P.get(o).y - g(c)); }
    for (const [c, v] of pose) {
      const o = rig.mapa.get(c); if (!o || v.length === 3) continue; const L = c.at(-1), t = c.slice(0, -1); let b; if (t === 'foot') b = Q().setFromEuler(e.set(0, 0, L === 'L' ? -v[0] : v[0])).multiply(Q().setFromEuler(e.set(v[1], 0, 0))).multiply(DEITADO);
      else { const k = { upperLeg: 'lowerLeg', lowerLeg: 'foot', upperArm: 'lowerArm', lowerArm: 'hand' }[t], f = k && rig.mapa.get(k + L), dd = t === 'hand' && rig.dedos(L), r = dd ? dd.m.clone().sub(dd.mao) : f ? rig.pos.get(f).clone().sub(rig.pos.get(o)) : null; if (!r) continue; const n = Math.hypot(v[0], v[1]), y = THREE.MathUtils.clamp((chao + (k ? g(k + L) : g('hand' + L) * 0.8) + v[2] * H - P.get(o).y) / r.length(), -0.85, 0.85), q = Math.sqrt(1 - y * y) / n, d = V().set(v[0] * q, y, v[1] * q); b = Q().setFromUnitVectors(r.normalize().applyQuaternion(DEITADO), d).multiply(DEITADO).premultiply(Q().setFromAxisAngle(d, v[3])); }
      F.set(o, b.multiply(rig.mundo.get(o))); andar();
    } return this;
  }
  deitar(o, w, k) { const s = this.f.get(o); if (!s) return; const d = s.v.clone().applyQuaternion(w), l = s.col ? 0.02 : -0.03; if (s.col ? Math.abs(d.y) <= l : d.y >= l) return; const h = Math.hypot(d.x, d.z) || 1e-6, c = Math.sqrt(1 - l * l) / h; w.premultiply(Q().slerp(Q().setFromUnitVectors(d, V().set(d.x * c, l, d.z * c).normalize()), k)); }
  menor(W, quadril) { const { rig } = this, P = new Map(), hq = rig.mapa.get('hips'); let y = 1e9; for (const o of rig.nos) { let p; if (o === hq) p = quadril.clone(); else { const a = P.get(o.parent); if (!a) continue; p = rig.pos.get(o).clone().sub(rig.pos.get(o.parent)).applyQuaternion(rig.mundo.get(o.parent).clone().invert()).applyQuaternion(W.get(o.parent)).add(a); } P.set(o, p); const g = GROSSO[rig.canon.get(o)]; if (g) y = Math.min(y, p.y - g * this.H); } return y; }
}
const SOLTO = /^G_(Anda\d?|Corre|DisparaLivre|Parado)$|^(Idle|Walking_A|Running_[AB])_L$/; // braços soltos: passam por fora da armadura, sem encostar no corpo
export function converter(clip, org, dst) { // reescreve o clipe do esqueleto org para o dst
  const mx = new THREE.AnimationMixer(org.raiz), ac = mx.clipAction(clip); ac.setLoop(THREE.LoopOnce); ac.clampWhenFinished = true; ac.play();
  const n = Math.max(2, Math.round(clip.duration * 30) + 1), tempos = new Float32Array(n), saida = new Map(), corr = new Map();
  for (const [a, b] of PAR) { const x = [org, dst].map((r) => { const m = r.mapa.get(a), k = r.mapa.get(b); return m && k ? r.pos.get(k).clone().sub(r.pos.get(m)).normalize() : null; }); if (x[0] && x[1]) corr.set(a, Q().setFromUnitVectors(x[1], x[0])); } // pose em A vira pose em T
  for (const s of ['L', 'R']) if (corr.has('lowerArm' + s)) corr.set('hand' + s, corr.get('lowerArm' + s));
  for (const s of ['L', 'R']) { const p = dst.palma(s, org), b = corr.get('lowerArm' + s); if (!p || !b) continue; const e = p.eixo, d = p.q.clone().multiply(b.clone().invert()), k = d.x * e.x + d.y * e.y + d.z * e.z, tw = Q().set(e.x * k, e.y * k, e.z * k, d.w).normalize(); if (tw.w < 0) tw.set(-tw.x, -tw.y, -tw.z, -tw.w); corr.set('lowerArm' + s, Q().slerp(tw, 0.55).multiply(b)); corr.set('hand' + s, p.q); } // o antebraço absorve metade da torção
  const pares = []; for (const o of dst.nos) { const c = dst.canon.get(o), f = c && org.mapa.get(c); if (f) { const q = org.mundo.get(f).clone().invert(), r = dst.mundo.get(o).clone(); if (corr.has(c)) r.premultiply(corr.get(c)); pares.push([o, f, q, r]); saida.set(o, new Float32Array(n * 4)); } }
  const braco = new Map(); for (const l of ['L', 'R']) { const o = dst.mapa.get('upperArm' + l), f = dst.mapa.get('lowerArm' + l); if (o && f && dst.dedos(l)) braco.set(o, dst.pos.get(f).clone().sub(dst.pos.get(o)).normalize().applyQuaternion(dst.mundo.get(o).clone().invert())); } // proporção realista: braços mais junto ao corpo que nos bonecos do acervo
  const alvo = new Map(pares.map((p) => [p[0], p])), hO = org.mapa.get('hips'), hD = dst.mapa.get('hips'), pH = new Float32Array(n * 3), peD = dst.mapa.get('footL'), yQ = dst.pos.get(hD).y, yP = peD ? dst.pos.get(peD).y : 0, esc = (yP < -0.05 ? (yQ - yP) * 1.11 : yQ) / Math.max(1e-4, org.pos.get(hO).y); // há esqueletos com a origem no meio do corpo: ali a altura do quadril se mede a partir do pé
  const cai = /^Death/.test(clip.name) ? new Queda(dst).preparar(clip.name) : null;
  const paiInv = new THREE.Matrix4().makeRotationFromQuaternion(dst.vira).multiply(dst.paiQuadril).invert(), W = new Map(), t = V(), s = V(), q = Q(), m = new THREE.Matrix4(), g = new THREE.Matrix4().makeRotationFromQuaternion(org.vira);
  let q0h = 0, q1h = 0; if (cai) for (const [x, f] of [[0, (y) => { q0h = y; }], [clip.duration - 1e-4, (y) => { q1h = y; }]]) { mx.setTime(x); org.raiz.updateWorldMatrix(true, true); f(t.setFromMatrixPosition(hO.matrixWorld).applyMatrix4(org.inv).y); }
  const altQ = [], quadris = [], pesos = [];
  for (let i = 0; i < n; i++) {
    tempos[i] = Math.min(clip.duration, i / 30); mx.setTime(Math.min(tempos[i], clip.duration - 1e-4)); org.raiz.updateWorldMatrix(true, true); const inv = m.copy(g).multiply(org.raiz.matrixWorld.clone().invert()).clone();
    let pq = 0; if (cai) { const y = t.setFromMatrixPosition(hO.matrixWorld).applyMatrix4(org.inv).y; pq = THREE.MathUtils.clamp((q0h - y) / Math.max(1e-4, q0h - q1h), 0, 1) ** 3; }
    for (const o of dst.nos) {
      const P = W.get(o.parent), pai = P || (o === dst.raiz ? Q() : dst.mundo.get(o.parent) || Q()), a = alvo.get(o); let w;
      if (a) { m.multiplyMatrices(inv, a[1].matrixWorld).decompose(t, q, s); w = q.clone().multiply(a[2]).multiply(a[3]); const br = braco.get(o); if (br) { t.copy(br).applyQuaternion(w); const el = Math.acos(THREE.MathUtils.clamp(-t.y, -1, 1)) * 57.3, k = SOLTO.test(clip.name) ? 0 : THREE.MathUtils.smoothstep(el, 4, 24) * (1 - THREE.MathUtils.smoothstep(el, 45, 85)); if (k > 0) w.premultiply(Q().setFromAxisAngle(s.crossVectors(t, BAIXO).normalize(), k * 0.36)); } if (pq > 0) { const f = cai.fim.get(o); if (f) w.slerp(f, pq); else cai.deitar(o, w, pq); } pai.clone().invert().multiply(w).normalize().toArray(saida.get(o), i * 4); } else w = o === dst.raiz ? dst.mundo.get(o).clone() : pai.clone().multiply(dst.local.get(o));
      W.set(o, w);
    }
    m.multiplyMatrices(inv, hO.matrixWorld).decompose(t, q, s); t.sub(org.pos.get(hO)).multiplyScalar(esc).add(dst.pos.get(hD)); if (cai) { pesos.push(pq); quadris.push(t.clone()); altQ.push(cai.menor(W, t)); } else t.applyMatrix4(paiInv).toArray(pH, i * 3);
  }
  const piso = cai ? cai.menor(dst.mundo, dst.pos.get(hD)) : 0; // onde as solas pisam em repouso
  if (cai) quadris.forEach((v, i) => { let s2 = 0; for (let j = -2; j <= 2; j++) s2 += altQ[Math.min(n - 1, Math.max(0, i + j))]; v.y -= (s2 / 5 - altQ[0] * (1 - pesos[i]) - piso * pesos[i]) * Math.min(1, i / 4); v.applyMatrix4(paiInv).toArray(pH, i * 3); });
  ac.stop(); mx.uncacheRoot(org.raiz);
  for (const [o, q0] of org.local) o.quaternion.copy(q0);
  const tr = [...saida].map(([o, v]) => new THREE.QuaternionKeyframeTrack(THREE.PropertyBinding.sanitizeNodeName(o.name) + '.quaternion', tempos, v)); tr.push(new THREE.VectorKeyframeTrack(THREE.PropertyBinding.sanitizeNodeName(hD.name) + '.position', tempos, pH));
  return new THREE.AnimationClip(clip.name, clip.duration, tr).optimize();
}
const JUNTA = 0.12; // o indicador encosta nos outros dedos
// Fecha os dedos em volta do cabo da arma (modelos com dedos articulados). modo: 'solta' (andando), 'corre' (punho frouxo) ou 'aberta' (gestos); sem modo, aperta o cabo
const FOLGADA = { solta: 0.9, corre: 1.9, aberta: 0.38 }, CURVA = { solta: [0.13, 0.5, 0.35], corre: [0.42, 0.7, 0.45], aberta: [0.42, 0.62, 0.4] }, /* andando, a dobra é no meio do dedo e não na base: mão em concha */ DEDOS = ['index', 'middle', 'ring', 'pinky'];
export function fecharMao(rig, lado, k = 1, modo = null, alvo = null) {
  const mao = rig.mapa.get('hand' + lado); if (!mao) return; const d = rig.dedos(lado), z = d ? d.i.clone().sub(d.m).normalize() : new THREE.Vector3(0, 0, 1), s = lado === 'L' ? -1 : 1, livre = d && modo && FOLGADA[modo];
  mao.traverse((o) => {
    if (o === mao || !DEDO.test(o.name) || !rig.local.has(o)) return; const pol = /thumb/i.test(o.name), pai = rig.mundo.get(o.parent), r = Q();
    if (!livre) { r.setFromAxisAngle(z, s * (pol ? 0.45 : 1.05) * k); if (!pol && /index1/i.test(o.name) && d) r.premultiply(Q().setFromAxisAngle(d.m.clone().sub(d.mao).normalize().cross(z).normalize(), JUNTA * (lado === 'L' ? 1 : -1))); }
    else { let n = 0; for (let x = o.parent; x && x !== mao; x = x.parent) if (DEDO.test(x.name)) n++;
      const f = d.m.clone().sub(d.mao).normalize();
      if (pol) { if (n === 0) { let p = o; while (p.children.some((c) => DEDO.test(c.name))) p = p.children.find((c) => DEDO.test(c.name)); const t = rig.pos.get(p).clone().sub(rig.pos.get(o)).normalize(), palma = f.clone().applyAxisAngle(z, s * Math.PI / 2), quer = f.clone().addScaledVector(palma, modo === 'solta' ? 0.34 : 0.28 + 0.22 * livre).addScaledVector(z, modo === 'solta' ? 0.1 : 0.3 - 0.12 * livre).normalize(); r.slerp(Q().setFromUnitVectors(t, quer), modo === 'aberta' ? 0.3 : modo === 'solta' ? 0.8 : 0.62); } else r.setFromAxisAngle(z, s * 0.16 * livre); } // polegar encostado no indicador, não aberto em garra
      else { const i = Math.max(0, DEDOS.findIndex((x) => o.name.toLowerCase().includes(x))); r.setFromAxisAngle(z, s * CURVA[modo][Math.min(2, n)] * livre * (0.84 + i * 0.11)); if (n === 0) { const rumo = (x) => { const c = x?.children.find((q) => DEDO.test(q.name) && rig.pos.has(q)); return c && rig.pos.get(c).clone().sub(rig.pos.get(x)).normalize(); }, eu = rumo(o); let meio = null; mao.traverse((x) => { if (!meio && /middle/i.test(x.name)) meio = rumo(x); }); if (eu && meio) r.multiply(Q().slerp(Q().setFromUnitVectors(eu, meio.clone().addScaledVector(z, (1 - i) * (modo === 'solta' ? -0.09 : 0.05)).normalize()), 0.9)); } } } // dedos juntos: a pose de repouso é espalmada
    const q = rig.local.get(o).clone().premultiply(pai.clone().invert().multiply(r).multiply(pai)); if (alvo) alvo.push([o, q]); else o.quaternion.copy(q);
  });
}

export class Acervo {
  constructor(ativos) { this.at = ativos; this.cache = new Map(); this.rigs = new Map(); }
  async iniciar() { const u = this.at.man.animacaoBase; if (!u) return; const g = await this.at.pedir(u, 10); this.at.cache.get(u).fixo = true; this.base = { rig: new Rig(g.scene), clipes: new Map(g.animations.map((c) => [c.name, c])) }; criarGestos(this.base); }
  async fonte(estilo, acao, proprios) { // ordem: clipe do próprio modelo > arquivo do estilo > arquivo comum > acervo base
    if (proprios) { const g = await this.at.pedir(proprios, 5).catch(() => null), c = g?.animations.find((x) => acaoDoNome(x.name) === acao); if (c) return { clip: c, rig: this.rigDe(proprios, g) }; }
    for (const u of [this.at.man.animacoes?.[`${estilo}/${acao}`], this.at.man.animacoes?.[`comum/${acao}`]]) if (u) { const g = await this.at.pedir(u, 5).catch(() => null); if (g?.animations[0]) return { clip: g.animations[0], rig: this.rigDe(u, g) }; }
    return this.doBase((ESTILOS[estilo] || COMUM)[acao]);
  }
  doBase(nome) { const c = nome && this.base?.clipes.get(nome); return c ? { clip: c, rig: this.base.rig } : null; }
  rigDe(u, g) { if (!this.rigs.has(u)) this.rigs.set(u, new Rig(g.scene)); return this.rigs.get(u); }
  adaptar(f, rig) { const k = f.clip.uuid + rig.assinatura; let c = this.cache.get(k); if (!c) this.cache.set(k, c = converter(f.clip, f.rig, rig)); return c; } // esqueletos iguais compartilham o mesmo clipe
  async clipe(rig, estilo, acao, proprios) { const f = await this.fonte(estilo, acao, proprios); if (f && !this.cache.has(f.clip.uuid + rig.assinatura)) await folga(); return f && this.adaptar(f, rig); }
}
