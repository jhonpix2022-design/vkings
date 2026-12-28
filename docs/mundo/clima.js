// O tempo que faz em cada lugar: sol, nuvens, neblina, chuva, tempestade com raios, neve, nevasca e cinza do vulcão.
// Sai do relógio do mundo, então quem joga junto vê a mesma chuva.
import * as THREE from 'three';
import { U, clamp, lerp, heightAt } from '../world.js';
const TURNO = 210; // segundos de cada tempo
const TIPOS = { // nuvem 0-1, chuva, neve, cinza, névoa (multiplica), vento, mar
  limpo: { nuvem: 0, vento: 0.2 }, nublado: { nuvem: 0.5, vento: 0.4, nevoa: 1.1 }, neblina: { nuvem: 0.62, vento: 0.05, nevoa: 2.5 }, chuva: { nuvem: 0.78, chuva: 0.6, vento: 0.5, nevoa: 1.45, mar: 0.15 }, tempestade: { nuvem: 1, chuva: 1, vento: 1, nevoa: 1.8, mar: 0.5, raios: 1 }, neve: { nuvem: 0.62, neve: 0.55, vento: 0.25, nevoa: 1.35 }, nevasca: { nuvem: 0.92, neve: 1, vento: 1, nevoa: 2.7, mar: 0.25 }, cinza: { nuvem: 0.6, cinza: 0.7, vento: 0.2, nevoa: 1.4 },
};
const LUGAR = { hrafnvik: 'limpo limpo limpo limpo nublado nublado chuva chuva tempestade neblina', skogar: 'limpo limpo limpo nublado neblina neblina chuva chuva chuva tempestade', vetrheim: 'limpo limpo nublado neve neve neve neve nevasca nevasca neblina', galdrheim: 'limpo limpo limpo limpo nublado neblina neblina chuva chuva tempestade', eldmark: 'limpo limpo limpo nublado cinza cinza cinza cinza tempestade neblina', mar: 'limpo limpo limpo limpo nublado nublado neblina chuva tempestade tempestade' };
export const NOME = { limpo: 'Céu limpo', nublado: 'Céu fechado', neblina: 'Neblina', chuva: 'Chuva', tempestade: 'Tempestade', neve: 'Neve', nevasca: 'Nevasca', cinza: 'Chuva de cinza' };
const CHAVES = ['nuvem', 'chuva', 'neve', 'cinza', 'vento', 'mar', 'raios'], sorte = (a, b) => { const s = Math.sin(a * 91.7 + b * 47.3 + 3.1) * 43758.5453; return s - Math.floor(s); };
const cinza = new THREE.Color(), COR = new THREE.Color();

export class Clima {
  constructor(G, touch) {
    Object.assign(this, { G, touch, tipo: 'limpo', forcado: null, agora: { nevoa: 1, ...Object.fromEntries(CHAVES.map((k) => [k, 0])) }, raio: 0, proxRaio: 6, lugar: 'hrafnvik' }); G.clima = this;
    const n = this.n = touch ? 1100 : 2600, A = new Float32Array(n * 6), B = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); A.set([x, y, z, x, y, z], i * 6); B.set([0, 1], i * 2); }
    const caixa = `uniform float uTime,uForca;uniform vec3 uCam;uniform vec2 uVento;`, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(A, 3)); g.setAttribute('aP', new THREE.BufferAttribute(B, 1));
    this.u = { uTime: U.uTime, uForca: { value: 0 }, uCam: { value: new THREE.Vector3() }, uVento: { value: new THREE.Vector2() }, uCor: { value: new THREE.Color() }, uH: { value: 800 }, uTeto: { value: -99 } };
    this.gotas = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: `attribute float aP;varying float vA;${caixa}void main(){vec3 B=vec3(26.,18.,26.),v=vec3(uVento.x*7.,-24.-position.x*7.,uVento.y*7.),q=position*B+v*uTime;q=mod(q-uCam+B*.5,B)-B*.5+uCam;vA=(1.-aP*.85)*step(position.z*.999,uForca);q-=v*aP*.028;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`, fragmentShader: 'varying float vA;uniform vec3 uCor;void main(){if(vA<.01)discard;gl_FragColor=vec4(uCor,vA*.34);}' }));
    const m = touch ? 1300 : 3200, C = new Float32Array(m * 3); for (let i = 0; i < m * 3; i++) C[i] = Math.random(); const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(C, 3)); this.uf = { ...this.u, uForca: { value: 0 }, uCor: { value: new THREE.Color() } };
    this.flocos = new THREE.Points(h, new THREE.ShaderMaterial({ uniforms: this.uf, transparent: true, depthWrite: false, vertexShader: `varying float vA;uniform float uH;${caixa}void main(){vec3 B=vec3(30.,16.,30.),v=vec3(uVento.x*9.,-1.5-position.x*1.2,uVento.y*9.),q=position*B+v*uTime+vec3(sin(uTime*1.3+position.y*40.),0.,cos(uTime*1.1+position.x*40.))*.5;q=mod(q-uCam+B*.5,B)-B*.5+uCam;vec4 e=viewMatrix*vec4(q,1.);vA=step(fract(position.z*7.31),uForca)*smoothstep(15.,9.,-e.z)*smoothstep(.4,1.4,-e.z);gl_Position=projectionMatrix*e;gl_PointSize=clamp((.022+.03*position.y)*uH/max(.5,-e.z),1.2,9.);}`, fragmentShader: 'varying float vA;uniform vec3 uCor;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.35,d)*vA;if(a<.01)discard;gl_FragColor=vec4(uCor,a*.85);}' }));
    for (const o of [this.gotas, this.flocos]) { o.frustumCulled = false; o.renderOrder = 4; o.visible = false; G.scene.add(o); }
  }
  sortear(lugar) { const G = this.G; if (this.forcado) return this.forcado; if (G.mode === 'title' || G.save.time < 240 || G.valhalla?.ativo) return 'limpo'; const L = LUGAR[lugar].split(' '), k = Math.floor(Date.now() / 1000 / TURNO); return L[Math.floor(sorte(k % 9973, lugar.length * 7 + lugar.charCodeAt(1)) * L.length)]; }
  get molhado() { return this.agora.chuva > 0.25; } // quem está na rua procura abrigo
  get frio() { return this.agora.neve > 0.6; }
  atualizar(dt, camera) {
    const { G, agora: a } = this, mar = G.mode !== 'title' && G.mundo?.noMar() && Math.min(...G.reinos.map((r) => Math.hypot(r.x - G.pl.pos.x, r.z - G.pl.pos.z))) > 270; this.lugar = mar ? 'mar' : G.mundo?.casa || 'hrafnvik';
    const t = this.sortear(this.lugar), T = TIPOS[t], k = 1 - Math.exp(-dt * (this.pressa || 0.14)); if (t !== this.tipo) { this.tipo = t; if (G.mode === 'play' && !G.valhalla?.ativo && ['chuva', 'tempestade', 'nevasca', 'cinza', 'neblina'].includes(t)) G.hud.nota({ chuva: 'Nuvens de chuva chegando', tempestade: 'Uma tempestade se aproxima', nevasca: 'O vento traz uma nevasca', cinza: 'O vulcão sopra cinza no ar', neblina: 'A neblina desce sobre a terra' }[t], false); }
    for (const c of CHAVES) a[c] += ((T[c] || 0) - a[c]) * k; a.nevoa += ((T.nevoa || 1) - a.nevoa) * k; if (G.alem) { for (const c of CHAVES) a[c] = 0; a.nevoa = 1; }
    U.uTempo.value = a.nuvem; U.uChuva.value = a.chuva; U.uMolha.value += ((a.chuva > 0.15 ? 1 : 0) - U.uMolha.value) * (1 - Math.exp(-dt * (a.chuva > 0.15 ? 0.12 : 0.02))); const c = camera.position, w = this.giro = (this.giro || 0) + dt * 0.02; this.u.uVento.value.set(Math.sin(w + 1) * a.vento, Math.cos(w + 1) * a.vento); this.u.uCam.value.copy(c); this.u.uH.value = G.motor.renderer.domElement.height;
    const luz = 1 - U.uNight.value * 0.72; this.u.uForca.value = a.chuva; this.u.uCor.value.set(0.62, 0.68, 0.76).multiplyScalar(luz); const nv = Math.max(a.neve, a.cinza); this.uf.uForca.value = nv; this.uf.uCor.value.setRGB(...(a.cinza > a.neve ? [0.2, 0.19, 0.19] : [0.93, 0.96, 1])).multiplyScalar(luz); const dentro = G.valhalla?.ativo; this.gotas.visible = a.chuva > 0.03 && !dentro; this.flocos.visible = nv > 0.03 && !dentro;
    if (a.chuva > 0.2) { this.pingo = (this.pingo || 0) + dt * 70 * a.chuva; while (this.pingo > 1) { this.pingo--; const r = 2 + Math.random() * 11, q = Math.random() * 6.28, x = c.x + Math.cos(q) * r, z = c.z + Math.sin(q) * r, y = heightAt(x, z); if (y > 0.05) G.fx.dull.add({ x, y: y + 0.04, z, vx: 0, vy: 0.7, vz: 0, life: 0.14, s: 0.05, c: [0.6, 0.66, 0.72], a: 0.35, g: 6 }); } } // respingo no chão
    this.raio = Math.max(0, this.raio - dt * 3.4); if (a.raios > 0.6 && G.mode === 'play' && (this.proxRaio -= dt) < 0) { this.proxRaio = 7 + Math.random() * 16; this.raio = 1; const d = 0.3 + Math.random() * 2.6; setTimeout(() => G.audio.trovao(1.2 - d * 0.28), d * 1000); setTimeout(() => { this.raio = Math.max(this.raio, 0.7); }, 130); }
    G.audio.tempo(a.chuva, Math.max(a.vento - 0.2, 0));
  }
  luz(sun, hemi, scene) { // depois da luz do dia: nuvens escurecem o sol e aproximam a névoa
    const a = this.agora, n = a.nuvem, r = this.raio * this.raio; if (n < 0.004 && r < 0.004) return; const L = 0.3 * U.uHor.value.r + 0.59 * U.uHor.value.g + 0.11 * U.uHor.value.b; cinza.setRGB(L * 0.9, L * 0.96, L * 1.04).multiplyScalar(lerp(1, 0.62, n)); if (a.neve > 0.1) cinza.multiplyScalar(1 + a.neve * 0.45); if (a.cinza > 0.1) cinza.multiply(COR.setRGB(1.05, 0.93, 0.86)); U.uHor.value.lerp(cinza, n * 0.9); U.uZen.value.lerp(cinza, n * 0.88); U.uGlow.value.multiplyScalar(1 - n * 0.92);
    sun.intensity *= 1 - n * 0.8; hemi.intensity *= 1 + n * 0.12; hemi.color.lerp(cinza.clone().multiplyScalar(1.5), n * 0.5); if (r > 0.004) { hemi.intensity += r * 5; U.uHor.value.addScalar(r * 0.35); U.uZen.value.addScalar(r * 0.3); }
    U.uSunCol.value.copy(sun.color).multiplyScalar(sun.intensity / 3.2); U.uFogD.value = scene.fog.density *= a.nevoa; scene.fog.color.copy(U.uHor.value);
  }
}
