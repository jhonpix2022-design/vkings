// Fogo a bordo: quando escurece, ou a tempestade fecha o céu, alguém da tripulação pega uma tocha e acende os tocheiros do navio, um a um. Depois fica de vigia na proa.
// Também diz ao mar quais chamas brilham na água e quais cascos estão por perto.
import * as THREE from 'three';
import { U, NOISE, clamp, lerp, smooth, soloAt, onda } from '../world.js';
import { Obra, tora } from '../cenario/formas.js';
import { TOCHEIROS } from '../cenario/obras.js';
import { LUZES } from './falas-mar.js';
const R = Math.random, rr = (a, b) => a + R() * (b - a), sort = (l) => l[(R() * l.length) | 0], MAX = 110, V = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), MEIA = new THREE.Matrix4().makeRotationY(Math.PI / 2), PASSO = 1.5;

export class Tochas {
  constructor(F) {
    Object.assign(this, { F, G: F.G, n: 0, t: 0, escuro: 0, falaT: 0 }); const g = new THREE.InstancedBufferGeometry(), p = [], k = [];
    for (const [h, l] of [[0, [[-0.5, 0], [0.5, 0], [0.5, 1.25], [-0.5, 1.25]]], [1, [[-1, -1], [1, -1], [1, 1], [-1, 1]]]]) for (const [x, y] of l) { p.push(x, y, 0); k.push(h); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(k, 1)); g.setIndex([4, 5, 6, 4, 6, 7, 0, 1, 2, 0, 2, 3]);
    this.aP = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); this.aS = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', this.aP); g.setAttribute('aS', this.aS); g.instanceCount = 0; this.g = g;
    this.o = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, uFogD: U.uFogD, uNight: U.uNight, uVento: { value: new THREE.Vector2() } },
      vertexShader: `attribute float aH;attribute vec4 aP;attribute vec2 aS;varying vec3 q;varying vec2 s;varying float vD;uniform float uTime,uFogD;uniform vec2 uVento;void main(){q=vec3(position.xy,aH);s=aS;vec3 c=aP.xyz,d=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);float l=distance(c,cameraPosition),t=aP.w;vec3 w;
        if(aH<.5){t*=1.+l*.004;float y=position.y;w=c+d*position.x*t*.95+normalize(vec3(0.,1.,0.)+u*.25)*y*t+vec3(uVento.x,0.,uVento.y)*y*y*t*.42;}else{t*=1.9+l*.012;w=c+vec3(0.,aP.w*.4,0.)+(d*position.x+u*position.y)*t;}vD=exp(-uFogD*uFogD*l*l*.6);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: `varying vec3 q;varying vec2 s;varying float vD;uniform float uTime,uNight;${NOISE}void main(){if(q.z>.5){float r=length(q.xy);float a=pow(max(0.,1.-r),2.6);gl_FragColor=vec4(vec3(1.,.42,.12)*a*s.y*vD*(.10+.26*uNight)*(.88+.12*sin(uTime*13.+s.x*40.)),1.);return;}
        float y=q.y/1.25,t=uTime*1.7+s.x*31.;float n=vn(vec2(q.x*3.1+s.x*9.,q.y*2.6-t*2.1))*.62+vn(vec2(q.x*7.3,q.y*5.8-t*3.9))*.38;float x=q.x+(n-.5)*(.18+y*.62),w=.34*pow(clamp(y*5.,0.,1.),.5)*pow(max(0.,1.-y*(.82+.45*n)),.8);float a=smoothstep(w,w*.25,abs(x))*step(.001,w);if(a<.01)discard;
        vec3 c=mix(vec3(2.4,.52,.06),vec3(3.6,2.1,.7),smoothstep(.35,1.,a)*(1.-y*.75));gl_FragColor=vec4(c*a*s.y*vD,1.);}` }));
    this.o.frustumCulled = false; this.o.renderOrder = 3; this.G.scene.add(this.o); this.postos = Array.from({ length: 6 }, () => ({ x: 9e3, y: 0, z: 9e3, torch: true, mudo: true, nau: true, luz: 17, lit: false }));
  }
  get escuridao() { const a = this.G.clima?.agora || {}; return Math.max(smooth(0.22, 0.5, U.uNight.value), smooth(0.8, 0.97, a.nuvem || 0) * (a.chuva > 0.5 || a.neve > 0.5 ? 1 : 0), smooth(1.7, 2.3, a.nevoa || 1)); }
  luzesDe(n) { return n.luzes ||= TOCHEIROS[n.grande ? 'navio' : 'bote'].map(([z, x, y]) => ({ x, y, z, on: false, k: 0, s: R() })); }
  gente(n) { return n.tripula.filter((t) => t.p && !t.m.motim); }
  por(x, y, z, tam, s, k) { if (this.n >= MAX) return; const i = this.n++; this.aP.array.set([x, y, z, tam], i * 4); this.aS.array.set([s, k], i * 2); }
  mudar(n, l, on, quieto) { if (l.on === on) return; l.on = on; if (quieto || n.perto > 60) { if (quieto) l.k = on ? 1 : 0; return; } n.ponto(l.x, l.y, l.z, V); const { fx, audio } = this.G, v = 1 / (1 + n.perto * 0.08); if (on) { audio.noise(260, 1500, 0.5, 0.3 * v); for (let i = 0; i < 9; i++) fx.hot.add({ x: V.x, y: V.y + 0.1, z: V.z, vx: rr(-0.9, 0.9), vy: rr(0.8, 2.6), vz: rr(-0.9, 0.9), life: rr(0.5, 1.2), s: 0.05, c: [5, 1.9, 0.4], c2: [2, 0.2, 0], g: 1.5, drag: 0.5 }); } else { audio.noise(3200, 900, 0.6, 0.22 * v, 'highpass'); for (let i = 0; i < 6; i++) fx.dull.add({ x: V.x, y: V.y + 0.1, z: V.z, vx: rr(-0.2, 0.2), vy: rr(0.5, 1.2), vz: rr(-0.2, 0.2), life: rr(0.9, 1.7), s: 0.12, grow: 0.7, c: [0.3, 0.3, 0.31], a: 0.2 }); } }
  apagou(n) { const l = this.luzesDe(n).filter((q) => q.on); if (l.length > 1 && n.grande) this.mudar(n, l.sort((a, b) => b.z - a.z)[0], false); } // onda na proa apaga a tocha da frente; a tripulação volta a acender
  diz(m, l) { const { G } = this; if (this.t < this.falaT || G.mode !== 'play') return; this.falaT = this.t + 24; m.falaAte = G.time + 2.4; G.hud.legenda(m.nome, sort(l), 2.8); G.audio.voz(m.sx || 'm', 1.7, 0.75, m.nome.length); }
  // ---------- a ronda de quem acende ----------
  ronda(n, quer, dt) {
    const L = this.luzesDe(n), { G, F } = this, livre = !n.motim && !n.presoA && !n.afundando && n.o.visible, falta = L.some((l) => l.on !== quer), g = this.gente(n); let A = n.ronda;
    if (A && (!livre || !g.includes(A.t))) { this.largar(n); A = null; }
    if (!livre) return; if (!g.length) { // sem tripulação, só quem está no leme cuida da luz da popa
      n.lumeT = (n.lumeT || 0) + dt; if (n.lumeT < 1.6) return; const l = L.find((q) => (quer && F.bordo === n ? q.z < -3 : false) !== q.on); if (l) { n.lumeT = 0; this.mudar(n, l, !l.on); } return; }
    if (n.perto > 260) { for (const l of L) this.mudar(n, l, quer, true); return; }
    if (!A) { if (!falta) return; const t = g[g.length - 1]; A = n.ronda = { t, x: t.s * 0.45, z: t.z, yaw: Math.PI, fase: 'vai', q: 0 }; t.posto = A; if (quer) this.diz(g[0].m, LUZES.acendam); }
    const chega = (x, z) => { const dz = z - A.z, dx = x - A.x, longe = Math.abs(dz) > 0.35, cx = longe ? (Math.abs(A.z) < 1.1 || A.z * z < 0 && Math.abs(A.z) < 1.6 ? 0.46 : 0) : x, ex = cx - A.x, p = PASSO * dt; A.x += clamp(ex, -p, p); if (!longe || Math.abs(ex) < 0.3) A.z += clamp(dz, -p, p); A.yaw = longe ? (dz > 0 ? 0 : Math.PI) : Math.atan2(dx, dz || 0.001); A.c = 'caminhada'; return Math.hypot(dx, dz) < 0.12; };
    A.aceso = quer || L.some((l) => l.on);
    if (A.fase === 'acende') { A.q += dt; A.c = 'acena'; A.ergue = clamp(A.q * 3); const l = L[A.i]; if (A.q > 0.95 && l.on !== quer) { this.mudar(n, l, quer); if (quer && R() < 0.5) A.t.m.falaAte = 0; } if (A.q > 1.5) { A.fase = 'vai'; A.q = 0; } return; }
    const alvo = L.map((l, i) => [l, i]).filter(([l]) => l.on !== quer).sort((a, b) => Math.abs(a[0].z - A.z) - Math.abs(b[0].z - A.z))[0];
    if (alvo) { const [l, i] = alvo, meio = Math.abs(l.x) < 0.3; if (chega(meio ? l.x + 0.44 : Math.sign(l.x) * Math.max(0.1, n.C.larg(l.z / n.C.L) - 0.55), l.z - (meio ? 0.12 : 0.18))) { A.fase = 'acende'; A.q = 0; A.i = i; A.yaw = Math.atan2(l.x - A.x, l.z - A.z); } return; }
    if (quer && g.length >= 3) { if (A.fase === 'vigia' || chega(0.12, 5.05)) { A.fase = 'vigia'; A.q += dt; A.yaw = Math.sin(A.q * 0.23) * 0.7; A.c = 'acena'; A.ergue = 0.86; } return; }
    if (chega(A.t.s * 0.5, A.t.z)) this.largar(n);
  }
  largar(n) { const A = n.ronda; if (!A) return; A.t.posto = null; if (A.o) A.o.visible = false; n.ronda = null; }
  outros(n, quer, dt) { // navios dos outros: o mesmo ofício, visto de longe
    const L = this.luzesDe(n); if (n.lumeV === undefined || n.perto > 330) { n.lumeV = 1; for (const l of L) this.mudar(n, l, quer, true); return; } n.lumeT = (n.lumeT ?? rr(0, 7)) - dt; if (n.lumeT > 0) return; const i = L.findIndex((l) => l.on !== quer); if (i < 0) { n.lumeA = null; n.lumeT = rr(0.5, 6); return; } if (n.lumeA !== i && n.grande) { n.lumeA = i; n.lumeT = 1.3; return; } this.mudar(n, L[i], quer); n.lumeA = null; n.lumeT = rr(1.2, 2.6);
  }
  mao(n, A) { // a tocha na mão de quem faz a ronda, sempre em pé
    const p = A.t.p, h = p.encaixe('mao_d'); let o = A.t.tocha; if (!o) { const b = new Obra(this.G.cen); b.por('casca', tora(0.022, 0.03, 0.52, { lados: 7, cor: '#8d7458' }).translate(0, -0.12, 0), tora(0.05, 0.062, 0.17, { lados: 8, cor: '#2a1d14' }).translate(0, 0.36, 0)); o = A.t.tocha = b.fim(); h.add(o); } A.o = o; o.visible = true; h.updateWorldMatrix(true, false); h.getWorldQuaternion(Q).invert(); o.quaternion.copy(Q); o.updateMatrixWorld(true); return o.localToWorld(V.set(0, 0.5, 0));
  }
  atualizar(dt, camera) {
    const { G, F } = this, W = G.world, c = camera.position, sopro = Math.sin(this.t * 9) * 0.04; this.t += dt; this.n = 0; if (!W.fires.includes(this.postos[0])) W.fires.push(...this.postos); const e = this.escuridao; this.quer = this.quer ? e > 0.25 : e > 0.6; this.escuro += (e - this.escuro) * Math.min(1, dt * 0.8);
    const naus = [...F.todos, ...(G.juntos?.negros() || [])]; for (const a of G.juntos?.amigos?.values() || []) if (a.nav) naus.push(a.nav); const acesas = [], v = G.clima?.u.uVento.value; if (v) this.o.material.uniforms.uVento.value.copy(v);
    for (const n of naus) {
      if (!n.o.visible || n.perto > 900 || n.x > 5000) { n.lumeV = undefined; continue; } const quer = this.quer && !n.afundando && !(n.vazio && !n.presoA);
      if (n === F.navio) this.ronda(n, quer && !n.livre, dt); else if (n === F.bote) this.outros(n, quer && F.bordo === n, dt); else this.outros(n, quer, dt);
      if (n.afundando) for (const l of this.luzesDe(n)) l.on = false;
      for (const l of this.luzesDe(n)) { l.k += ((l.on ? 1 : 0) - l.k) * Math.min(1, dt * (l.on ? 2.6 : 5)); if (l.k < 0.03) continue; n.ponto(l.x, l.y, l.z, V); this.por(V.x, V.y, V.z, (n.grande ? 0.62 : 0.5) * (0.4 + 0.6 * l.k), l.s, l.k); if (n.perto < 130) acesas.push([V.x, V.y + 0.3, V.z, l.k * (0.9 + sopro + 0.1 * Math.sin(this.t * 21 + l.s * 40)), Math.hypot(V.x - c.x, V.y - c.y, V.z - c.z)]); }
      const A = n.ronda; if (A?.t.p && n.perto < 75) { if (A.aceso) { const q = this.mao(n, A); this.por(q.x, q.y, q.z, 0.42, 0.37, 0.95); acesas.push([q.x, q.y + 0.2, q.z, 0.7, Math.hypot(q.x - c.x, q.y - c.y, q.z - c.z)]); } else if (A.o) A.o.visible = false; }
    }
    G.fx.dull.m.uniforms.uAmb.value = lerp(1, 0.3, U.uNight.value) * lerp(1, 0.8, U.uTempo.value); this.g.instanceCount = this.n; this.o.visible = this.n > 0; if (this.n) { this.aP.needsUpdate = this.aS.needsUpdate = true; }
    // luz de verdade no convés e nos rostos: as três lâmpadas do jogo vão para as chamas mais próximas
    const pl = G.pl.pos; acesas.sort((a, b) => a[4] - b[4]); const L = [...acesas].sort((a, b) => Math.hypot(a[0] - pl.x, a[2] - pl.z) - Math.hypot(b[0] - pl.x, b[2] - pl.z)); this.postos.forEach((f, i) => { const q = L[i]; f.lit = !!q; if (q) { f.x = q[0]; f.y = q[1] - 0.25; f.z = q[2]; f.luz = 12 * q[3] * lerp(0.45, 1, this.escuro); } else f.x = f.z = 9e3; });
    // brilho na água: as chamas mais próximas da câmera, a bordo ou em terra perto do mar
    if ((this.quadro = (this.quadro || 0) + 1) % 5 === 1) { const l = []; for (const f of W.fires) { if (!f.lit || f.nau || f.lava) continue; const d = Math.hypot(f.x - c.x, f.z - c.z); if (d > 130) continue; if (f.mar === undefined) { f.mar = false; for (let a = 0; a < 6.28 && !f.mar; a += 0.7) f.mar = soloAt(f.x + Math.cos(a) * 15, f.z + Math.sin(a) * 15) < -0.4; } if (f.mar) l.push([f.x, f.y + 0.4, f.z, f.big ? 3 : f.torch ? 0.9 : 1.6, d]); } this.terra = l; }
    const T = [...acesas, ...(this.terra || [])].sort((a, b) => a[4] - b[4]), forca = lerp(0.3, 1, U.uNight.value); U.uLuz.value.forEach((u, i) => { const q = T[i]; if (q) u.set(q[0], q[1], q[2], q[3] * forca); else u.w = 0; });
    // cascos perto: o mar faz espuma em volta deles e não entra no convés
    const P = naus.filter((n) => n.o.visible && n.perto < 150).sort((a, b) => a.perto - b.perto), B = W.ship, perto = B && Math.hypot(B.position.x - c.x, B.position.z - c.z) < 120; if (perto) { const i = P.findIndex((n) => n.perto > Math.hypot(B.position.x - c.x, B.position.z - c.z)); P.splice(i < 0 ? P.length : i, 0, B); }
    U.uNauD.value.forEach((d, i) => { const n = P[i]; if (!n) { d.x = 0; return; } const m = U.uNau.value[i]; if (n === B) { B.updateMatrixWorld(); m.copy(M.copy(B.matrixWorld).multiply(MEIA)).invert(); d.set(8.5, 1.75, 0.05, 1.3); } else { m.copy(n.o.matrixWorld).invert(); d.set(n.C.L, n.grande ? 1.75 : 0.78, clamp(Math.abs(n.v) / 10 + U.uBravo.value * 0.25), n.grande ? 1.3 : 0.5); } });
  }
}
