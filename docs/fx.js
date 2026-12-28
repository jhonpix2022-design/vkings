// Efeitos visuais (partículas, rastro do machado, ondas de choque) e som sintetizado.
import * as THREE from 'three';

class Pool {
  constructor(scene, n, add) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ life: 0 }));
    const g = this.g = new THREE.BufferGeometry(); this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.sz = new Float32Array(n); this.sm = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aC', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('aS', new THREE.BufferAttribute(this.sz, 1)); g.setAttribute('aN', new THREE.BufferAttribute(this.sm, 1));
    this.m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uH: { value: 800 }, uAmb: { value: 1 } },
      vertexShader: 'attribute vec4 aC;attribute float aS,aN;varying vec4 vC;varying float vN;uniform float uH;void main(){vC=aC;vN=aN;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=aS*uH/max(.3,-m.z);}',
      fragmentShader: `varying vec4 vC;varying float vN;uniform float uAmb;float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
        void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.15,d)*vC.a;if(vN>0.){vec2 q=gl_PointCoord+vN*57.;float n=vz(q*4.)*.5+vz(q*9.)*.32+vz(q*21.)*.18;a*=smoothstep(.36+d*.24,.8,n)*1.35;}if(a<.004)discard;gl_FragColor=vec4(vC.rgb*(vN>0.?uAmb:1.),a);}`, // água: gotas e névoa rasgada em vez de bola lisa
    });
    const o = new THREE.Points(g, this.m); o.frustumCulled = false; o.renderOrder = 3; scene.add(o);
  }
  add(o) { this.sm[this.i] = o.c[2] > 0.8 && o.c[0] > 0.6 && o.s > 0.08 ? 0.05 + Math.random() * 0.95 : 0; this.p[this.i] = { g: 0, drag: 0, grow: 0, a: 1, max: o.life, ...o }; this.i = (this.i + 1) % this.n; }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      const q = this.p[i]; if (q.life <= 0) { this.sz[i] = 0; continue; }
      q.life -= dt; q.vy -= q.g * dt; const k = Math.exp(-q.drag * dt); q.vx *= k; q.vy *= k; q.vz *= k; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (q.floor !== undefined && q.y < q.floor) { q.y = q.floor; q.vy *= -0.35; q.vx *= 0.6; q.vz *= 0.6; }
      const t = Math.max(0, q.life / q.max); this.pos.set([q.x, q.y, q.z], i * 3); this.sz[i] = Math.max(0, q.s + q.grow * (1 - t));
      const c = q.c, e = q.c2 || c; this.col.set([c[0] * t + e[0] * (1 - t), c[1] * t + e[1] * (1 - t), c[2] * t + e[2] * (1 - t), q.a * Math.min(1, t * 2.2) * Math.min(1, (q.max - q.life) * 14)], i * 4);
    }
    for (const n in this.g.attributes) this.g.attributes[n].needsUpdate = true;
  }
}
const R = (k = 1) => (Math.random() - 0.5) * 2 * k;

export class FX {
  constructor(scene) {
    this.hot = new Pool(scene, 900, true); this.dull = new Pool(scene, 420, false); this.scene = scene; this.rings = [];
    const n = this.tn = 40, g = this.tg = new THREE.BufferGeometry(); this.tp = new Float32Array(n * 6); const a = new Float32Array(n * 2), ix = [];
    for (let i = 0; i < n; i++) { a[i * 2] = a[i * 2 + 1] = 1 - i / (n - 1); if (i < n - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(this.tp, 3)); g.setAttribute('aA', new THREE.BufferAttribute(a, 1)); g.setIndex(ix);
    this.trail = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 0 } }, vertexShader: 'attribute float aA;varying float v;void main(){v=aA;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float v;uniform float uA;void main(){gl_FragColor=vec4(vec3(1.,.86,.62)*.8,v*v*uA);}' }));
    this.trail.frustumCulled = false; scene.add(this.trail); this.hist = [];
  }
  swing(axe, on, dt) { // rastro entre o cabo e a lâmina
    const u = this.trail.material.uniforms.uA; u.value += ((on ? 0.6 : 0) - u.value) * Math.min(1, dt * (on ? 25 : 12));
    axe.updateWorldMatrix(true, false); const a = new THREE.Vector3(0, 0.35, 0).applyMatrix4(axe.matrixWorld), b = new THREE.Vector3(0, 1.05, 0).applyMatrix4(axe.matrixWorld);
    this.hist.unshift([a, b]); this.age = (this.age || []); this.age.unshift(dt); let sum = 0, keep = 0; while (keep < this.age.length && sum < 0.15) sum += this.age[keep++]; keep = Math.max(keep, 3); this.hist.length = Math.min(this.hist.length, keep); this.age.length = Math.min(this.age.length, keep);
    if (this.hist.length < 3) return; const cv = [0, 1].map((k) => new THREE.CatmullRomCurve3(this.hist.map((q) => q[k]))); // curva suave entre as amostras
    for (let i = 0; i < this.tn; i++) { const t = i / (this.tn - 1), p = cv[0].getPoint(t), q = cv[1].getPoint(t); this.tp.set([p.x, p.y, p.z, q.x, q.y, q.z], i * 6); }
    this.tg.attributes.position.needsUpdate = true; this.trail.visible = u.value > 0.01;
  }
  flame(x, y, z, s) {
    this.hot.add({ x: x + R(0.28 * s), y: y + 0.15, z: z + R(0.28 * s), vx: R(0.25), vy: (1.5 + Math.random() * 1.3) * Math.sqrt(s), vz: R(0.25), life: 0.45 + Math.random() * 0.45, s: 0.62 * s, grow: -0.5 * s, c: [2.6, 1.05, 0.22], c2: [1.1, 0.1, 0.02], a: 0.42 });
    if (Math.random() < 0.09) this.hot.add({ x: x + R(0.3 * s), y: y + 0.5, z: z + R(0.3 * s), vx: R(0.8), vy: 2 + Math.random() * 1.6, vz: R(0.8), life: 1.3 + Math.random(), s: 0.055, c: [5, 1.9, 0.4], c2: [2, 0.2, 0], drag: 0.4 });
    if (Math.random() < 0.05) this.dull.add({ x, y: y + 1.2 * s, z, vx: 0.4 + R(0.2), vy: 1.2, vz: 0.2 + R(0.2), life: 2.6, s: 0.6 * s, grow: 1.9 * s, c: [0.06, 0.055, 0.06], a: 0.12 });
  }
  burst(x, y, z) { for (let i = 0; i < 90; i++) { const a = Math.random() * 6.28, v = 1 + Math.random() * 4; this.hot.add({ x: x + Math.cos(a) * 0.5, y: y + 0.3, z: z + Math.sin(a) * 0.5, vx: Math.cos(a) * v, vy: 3 + Math.random() * 11, vz: Math.sin(a) * v, life: 0.8 + Math.random() * 1.4, s: 0.35 * Math.random() + 0.08, c: [4, 1.6, 0.35], c2: [1.6, 0.15, 0], drag: 1.2, g: 2 }); } this.ring(x, y, z, 9, [3, 1.2, 0.3]); }
  spark(x, y, z, n) { for (let i = 0; i < n; i++) this.hot.add({ x, y, z, vx: R(6), vy: R(4) + 2, vz: R(6), life: 0.2 + Math.random() * 0.3, s: 0.07, c: [5, 3.2, 1.2], g: 14 }); this.hot.add({ x, y, z, vx: 0, vy: 0, vz: 0, life: 0.14, s: 1.3, c: [2, 1.4, 0.7], a: 0.7 }); }
  blood(x, y, z) { for (let i = 0; i < 12; i++) this.dull.add({ x, y, z, vx: R(3), vy: 1 + R(2), vz: R(3), life: 0.5, s: 0.13, c: [0.3, 0.012, 0.01], g: 12 }); }
  bone(x, y, z, a, n) { for (let i = 0; i < n; i++) this.dull.add({ x, y, z, vx: Math.sin(a) * 3.5 + R(2.6), vy: 2 + R(2.4), vz: Math.cos(a) * 3.5 + R(2.6), life: 0.7, s: 0.09 + Math.random() * 0.08, c: [0.55, 0.5, 0.4], g: 13 }); for (let i = 0; i < n / 2; i++) this.hot.add({ x, y, z, vx: R(3), vy: R(3), vz: R(3), life: 0.3, s: 0.12, c: [0.4, 1.8, 3] }); this.hot.add({ x, y, z, vx: 0, vy: 0, vz: 0, life: 0.1, s: 1.3, c: [1.6, 1.4, 1.1], a: 0.6 }); }
  soul(x, y, z) { for (let i = 0; i < 26; i++) this.hot.add({ x: x + R(0.4), y: y + Math.random() * 1.5, z: z + R(0.4), vx: R(0.5), vy: 1 + Math.random() * 2, vz: R(0.5), life: 1 + Math.random(), s: 0.16, c: [0.2, 1.1, 2.2], c2: [0, 0.2, 0.9], a: 0.7 }); }
  heal(x, y, z) { for (let i = 0; i < 16; i++) this.hot.add({ x: x + R(0.5), y: y + Math.random(), z: z + R(0.5), vx: 0, vy: 1.6, vz: 0, life: 0.8, s: 0.12, c: [2.4, 1.6, 0.3] }); }
  dust(x, y, z, n) { for (let i = 0; i < n; i++) this.dull.add({ x: x + R(0.3), y: y + 0.12, z: z + R(0.3), vx: R(1.5), vy: 0.5 + Math.random() * 0.6, vz: R(1.5), life: 0.7, s: 0.25, grow: 0.7, c: [0.2, 0.17, 0.13], a: 0.2, drag: 2 }); }
  splash(x, y, z) { for (let i = 0; i < 9; i++) this.dull.add({ x, y, z, vx: R(1.8), vy: 1.6 + Math.random() * 1.6, vz: R(1.8), life: 0.5, s: 0.1, c: [0.7, 0.8, 0.85], a: 0.7, g: 9 }); }
  mote(p, night) { const a = Math.random() * 6.28, d = 2 + Math.random() * 13; this.hot.add({ x: p.x + Math.cos(a) * d, y: p.y + Math.random() * 4, z: p.z + Math.sin(a) * d, vx: 0.4 + R(0.3), vy: R(0.2), vz: 0.2 + R(0.3), life: 3.5, s: 0.045, c: night ? [0.3, 1.4, 1] : [1.6, 1.1, 0.5], a: 0.6 }); }
  ring(x, y, z, r, c = [0.5, 1.3, 2.4]) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.25, z); this.scene.add(m); this.rings.push({ m, t: 0, r }); this.dust(x, y, z, 14);
  }
  update(dt) {
    this.hot.update(dt); this.dull.update(dt);
    this.rings = this.rings.filter((q) => { q.t += dt * 2.4; q.m.scale.setScalar(0.3 + q.r * (1 - (1 - q.t) ** 3)); q.m.material.opacity = Math.max(0, 1 - q.t); if (q.t < 1) return true; this.scene.remove(q.m); q.m.geometry.dispose(); q.m.material.dispose(); return false; });
  }
}

export class Sound {
  constructor() { this.on = true; this.next = 0; this.beat = 0; this.mood = 'calm'; }
  start() {
    if (this.c) { this.c.resume(); return; }
    try {
      const c = this.c = new (window.AudioContext || window.webkitAudioContext)(), out = this.out = c.createGain(); out.gain.value = this.on ? 0.8 : 0;
      const cp = c.createDynamicsCompressor(); out.connect(cp).connect(c.destination);
      const b = this.nb = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const amb = (f, q, g, lf, ld) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), gn = c.createGain(), l = c.createOscillator(), lg = c.createGain(); s.buffer = b; s.loop = true; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; gn.gain.value = g; l.frequency.value = lf; lg.gain.value = ld; l.connect(lg).connect(gn.gain); s.connect(fl).connect(gn).connect(out); s.start(); l.start(); return gn; };
      this.wind = amb(420, 0.8, 0.05, 0.11, 0.028); this.sea = amb(260, 0.4, 0.14, 0.14, 0.07);
    } catch { this.c = null; }
  }
  // chuva e vento contínuos; trovão que rola
  tempo(chuva, vento) { const c = this.c; if (!c) return; if (!this.gChuva) { const liga = (tipo, f, q) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; s.loop = true; fl.type = tipo; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(this.out); s.start(0, Math.random() * 2); return g; }; if (chuva < 0.02 && vento < 0.02) return; this.gChuva = liga('highpass', 2400, 0.4); this.gVento = liga('bandpass', 310, 1.1); } this.gChuva.gain.value = chuva * 0.13; this.gVento.gain.value = vento * (0.2 + 0.09 * Math.sin(c.currentTime * 0.9) + 0.06 * Math.sin(c.currentTime * 2.3)); }
  trovao(g = 1) { g = Math.max(0.3, g); this.noise(900, 60, 0.35, 0.7 * g, 'lowpass'); this.noise(260, 45, 3.2, 1.1 * g, 'lowpass', 1, 0.08); this.tone(62, 28, 2.6, 0.5 * g, 'sine', 0.05); this.noise(170, 40, 2.4, 0.6 * g, 'lowpass', 1, 1.3); }
  toggle() { this.on = !this.on; if (this.c) this.out.gain.value = this.on ? 0.8 : 0; return this.on; }
  noise(f, f2, t, g, type = 'bandpass', q = 1, at = 0) { if (!this.c || !(g > 1e-4)) return; const c = this.c, n = c.currentTime + at, s = c.createBufferSource(), fl = c.createBiquadFilter(), gn = c.createGain(); s.buffer = this.nb; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, n); fl.frequency.exponentialRampToValueAtTime(f2, n + t); gn.gain.setValueAtTime(g, n); gn.gain.exponentialRampToValueAtTime(0.001, n + t); s.connect(fl).connect(gn).connect(this.out); s.start(n, Math.random() * 2, t + 0.05); }
  tone(f, f2, t, g, type = 'sine', at = 0) { if (!this.c || !(g > 1e-4)) return; const c = this.c, n = c.currentTime + at, o = c.createOscillator(), gn = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(f2, n + t); gn.gain.setValueAtTime(0.0001, n); gn.gain.exponentialRampToValueAtTime(g, n + 0.008); gn.gain.exponentialRampToValueAtTime(0.0008, n + t); o.connect(gn).connect(this.out); o.start(n); o.stop(n + t + 0.05); }
  swing(h) { this.noise(h ? 500 : 800, h ? 1800 : 2600, 0.2, h ? 0.35 : 0.22, 'bandpass', 1.4, 0.06); }
  whoosh() { this.noise(400, 1100, 0.22, 0.16); }
  hit(h) { this.tone(h ? 150 : 190, 45, 0.2, 0.6); this.noise(1900, 500, 0.12, 0.5); this.noise(3600, 1500, 0.05, 0.3, 'highpass'); }
  clang(p) { for (const f of p ? [1240, 1865, 2790] : [520, 790]) this.tone(f, f * 0.98, p ? 0.7 : 0.18, 0.12, 'triangle'); this.noise(p ? 5000 : 900, 700, 0.1, 0.4); }
  hurt() { this.tone(170, 70, 0.28, 0.4, 'sawtooth'); this.noise(500, 150, 0.2, 0.5, 'lowpass'); }
  step(k, wet) { this.noise(wet ? 1300 : 330, wet ? 500 : 120, wet ? 0.16 : 0.08, 0.13 * k, wet ? 'bandpass' : 'lowpass'); }
  rise() { this.noise(180, 500, 1.1, 0.25); this.tone(58, 88, 1.1, 0.16, 'sawtooth'); }
  slam() { this.tone(95, 26, 0.6, 0.9); this.noise(420, 60, 0.5, 0.8, 'lowpass'); }
  roar() { this.tone(120, 48, 1.6, 0.45, 'sawtooth'); this.tone(83, 40, 1.8, 0.4, 'square'); this.noise(600, 160, 1.5, 0.45); }
  ignite() { this.noise(200, 1500, 1.2, 0.6); this.horn(); }
  horn() { for (const [f, a] of [[98, 0], [147, 0.75]]) { this.tone(f, f * 1.01, 1.8, 0.3, 'sawtooth', a); this.tone(f * 2, f * 2.01, 1.6, 0.1, 'triangle', a); } }
  // murmúrio de fala: não são palavras, só o som de alguém falando; o texto aparece na legenda
  voz(sx, dur, g, tom = 5) {
    if (!this.c) return; const c = this.c, n0 = c.currentTime + 0.02, base = (sx === 'f' ? 190 : 104) * (0.88 + (tom % 10) * 0.028), o = c.createOscillator(), en = c.createGain(), f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(), m = c.createGain(), lp = c.createBiquadFilter(); o.type = 'sawtooth'; f1.type = f2.type = 'bandpass'; f1.Q.value = 5; f2.Q.value = 8; lp.type = 'lowpass'; lp.frequency.value = 2600; m.gain.value = 0.2 * g; en.gain.setValueAtTime(0.0001, n0);
    let t = 0; while (t < dur) { const s = 0.09 + Math.random() * 0.1, v = [[730, 1150], [520, 1750], [300, 2150], [560, 900], [330, 850]][(Math.random() * 5) | 0], k = sx === 'f' ? 1.15 : 1, a = n0 + t; o.frequency.linearRampToValueAtTime(base * (1.12 - t / dur * 0.22 + (Math.random() - 0.5) * 0.16), a); f1.frequency.linearRampToValueAtTime(v[0] * k, a); f2.frequency.linearRampToValueAtTime(v[1] * k, a); en.gain.linearRampToValueAtTime(0.5 + Math.random() * 0.4, a + s * 0.35); en.gain.linearRampToValueAtTime(0.05, a + s); t += s + (Math.random() < 0.12 ? 0.14 : 0.015); }
    en.gain.linearRampToValueAtTime(0.0001, n0 + dur + 0.05); o.connect(en); en.connect(f1).connect(m); en.connect(f2).connect(m); m.connect(lp).connect(this.out); o.start(n0); o.stop(n0 + dur + 0.1);
  }
  oficio(t, g) { if (t === 'forja') { for (const f of [2093, 3140, 4410]) this.tone(f, f * 0.995, 0.5, 0.045 * g, 'triangle'); this.noise(4200, 1800, 0.04, 0.16 * g, 'highpass'); } else { this.noise(900, 240, 0.09, 0.4 * g); this.tone(210, 90, 0.08, 0.22 * g); } }
  povo(g = 1) { for (let k = 0; k < 7; k++) { const f = 150 + Math.random() * 190, a = Math.random() * 0.25; this.tone(f, f * 1.35, 0.5, 0.05 * g, 'sawtooth', a); this.tone(f * 1.35, f * 0.95, 0.7, 0.045 * g, 'sawtooth', a + 0.45); } this.noise(1300, 700, 1, 0.12 * g, 'bandpass', 1); }
  corda() { this.tone(420, 150, 0.16, 0.22, 'triangle'); this.noise(2600, 900, 0.1, 0.22); }
  flecha() { this.noise(1500, 300, 0.1, 0.35); this.tone(180, 80, 0.08, 0.25); }
  agua(g = 1) { this.noise(900, 260, 0.7, 0.3 * g, 'lowpass'); this.noise(2400, 900, 0.35, 0.12 * g); }
  madeira(g = 1) { this.tone(110, 55, 0.35, 0.5 * g, 'sawtooth'); this.noise(700, 160, 0.4, 0.6 * g, 'lowpass'); this.noise(2200, 700, 0.12, 0.3 * g); }
  uivo(g = 1) { for (const [f, a] of [[1, 0], [1.26, 0.35]]) { this.tone(260 * f, 470 * f, 0.7, 0.1 * g, 'triangle', a); this.tone(470 * f, 330 * f, 1.5, 0.12 * g, 'triangle', a + 0.62); } }
  bicho(t, g = 1) { if (t === 'urso') { this.tone(95, 48, 1, 0.45 * g, 'sawtooth'); this.noise(420, 130, 0.9, 0.4 * g, 'lowpass'); } else if (t === 'lobo') { this.tone(150, 90, 0.4, 0.25 * g, 'sawtooth'); this.noise(700, 260, 0.35, 0.2 * g); } else if (t === 'javali') { this.tone(120, 210, 0.22, 0.3 * g, 'sawtooth'); this.tone(230, 130, 0.25, 0.25 * g, 'sawtooth', 0.2); } else this.tone(520, 300, 0.22, 0.14 * g, 'triangle'); }
  sopro(g = 1, grande) { this.noise(grande ? 700 : 1100, grande ? 260 : 500, grande ? 1.5 : 0.6, 0.55 * g, 'bandpass', 0.7); if (grande) this.tone(70, 48, 1.1, 0.16 * g, 'sine'); }
  marinho(t, g = 1) { if (t === 'perigo') { for (const a of [0, 0.42, 0.75, 1]) { this.tone(65, 62, 0.3, 0.4, 'sawtooth', a); this.tone(69, 65, 0.3, 0.2, 'triangle', a + 0.02); } } else if (t === 'orca') { this.tone(900, 1900, 0.35, 0.09 * g, 'triangle'); this.tone(1500, 700, 0.5, 0.08 * g, 'sine', 0.3); } else if (t === 'golfinho') for (let k = 0; k < 5; k++) this.tone(2400 + Math.random() * 900, 3400, 0.06, 0.05 * g, 'triangle', k * 0.08); else if (t === 'baleia') { this.tone(190, 320, 1.4, 0.16 * g, 'sine'); this.tone(320, 120, 1.8, 0.14 * g, 'sine', 1.3); } else if (t === 'morsa') { this.tone(105, 62, 0.9, 0.4 * g, 'sawtooth'); this.noise(380, 150, 0.8, 0.35 * g, 'lowpass'); } else if (t === 'foca') for (const a of [0, 0.32]) { this.tone(330, 240, 0.2, 0.16 * g, 'sawtooth', a); this.noise(900, 500, 0.16, 0.1 * g, 'bandpass', 2, a); } else { this.noise(300, 90, 0.5, 0.5 * g, 'lowpass'); this.tone(60, 40, 0.5, 0.3 * g); } }
  moeda() { for (const [f, a] of [[1760, 0], [2217, 0.07], [2637, 0.13]]) this.tone(f, f, 0.3, 0.1, 'triangle', a); }
  drink() { this.tone(330, 660, 0.18, 0.2); this.tone(495, 880, 0.25, 0.16, 'sine', 0.1); }
  music(mood, sea) { // lira esparsa na exploração, tambores no combate
    if (!this.c) return; const c = this.c, n = c.currentTime; this.sea.gain.value = 0.02 + sea * 0.16;
    if (n < this.next - 0.1) return; if (this.next < n - 1) this.next = n; const at = Math.max(0, this.next - n), i = this.beat++;
    if (mood === 'festa') { const M = [293.7, 0, 440, 392, 349.2, 392, 440, 0, 523.3, 440, 392, 349.2, 329.6, 349.2, 293.7, 0, 349.2, 0, 440, 523.3, 587.3, 523.3, 440, 392, 440, 392, 349.2, 329.6, 293.7, 329.6, 293.7, 0], f = M[i % 32]; if (f) { this.tone(f, f, 0.26, 0.1, 'triangle', at); this.tone(f * 2, f * 2, 0.16, 0.035, 'sine', at); } if (i % 4 === 0) { this.tone(105, 46, 0.22, 0.42, 'sine', at); this.tone(i % 16 < 8 ? 146.8 : 130.8, i % 16 < 8 ? 146.8 : 130.8, 0.7, 0.06, 'sawtooth', at); } if (i % 4 === 2) this.noise(1900, 900, 0.07, 0.2, 'bandpass', 1, at); this.next += 0.19; }
    else if (mood === 'calm') { const S = [110, 130.8, 146.8, 164.8, 196, 220, 261.6, 293.7]; if (Math.random() < 0.6) { const f = S[Math.floor(Math.random() * 8)]; this.tone(f, f, 2.4, 0.085, 'triangle', at); if (Math.random() < 0.35) this.tone(f * 1.5, f * 1.5, 2, 0.045, 'triangle', at + 0.02); } if (i % 8 === 0) this.tone(55, 55.2, 5.5, 0.13, 'triangle', at); this.next += 0.66; }
    else { const boss = mood === 'boss', p = boss ? [1, 0, .5, .7, 0, .5, 1, .4] : [1, 0, 0, .5, .8, 0, .4, 0], v = p[i % 8]; if (v) { this.tone(84 * (v < 0.6 ? 1.5 : 1), 38, 0.34, 0.62 * v, 'sine', at); this.noise(240, 80, 0.1, 0.35 * v, 'lowpass', 1, at); } if (i % 16 === 0) { const f = [55, 65.4, 49, 58.3][(i / 16) % 4]; this.tone(f, f, 3, 0.17, 'sawtooth', at); } this.next += boss ? 0.185 : 0.23; }
  }
}
