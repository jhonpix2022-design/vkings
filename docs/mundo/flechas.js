// Flechas de todo mundo: jogador, caçadores e piratas. Voam com peso, fincam em madeira e chão, e podem estar em chamas.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { soloAt, tronco, onda, tune } from '../world.js';
export const PESO = 9.8, MAX = 90;
// velocidade inicial para acertar um ponto (arco baixo)
export function mirar(de, em, v, g = PESO) { const dx = em.x - de.x, dz = em.z - de.z, d = Math.hypot(dx, dz) || 1e-3, h = em.y - de.y, q = v ** 4 - g * (g * d * d + 2 * h * v * v), a = q < 0 ? 0.75 : Math.atan((v * v - Math.sqrt(q)) / (g * d)), c = Math.cos(a) * v; return new THREE.Vector3(dx / d * c, Math.sin(a) * v, dz / d * c); }
function geo() {
  const pinta = (g, c) => { g = g.index ? g.toNonIndexed() : g; const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
  const L = [pinta(new THREE.CylinderGeometry(0.0085, 0.0085, 0.78, 6).rotateX(Math.PI / 2).translate(0, 0, -0.39), '#a5835a'), pinta(new THREE.ConeGeometry(0.022, 0.085, 4).rotateX(Math.PI / 2).translate(0, 0, 0.03), '#8d949c')];
  for (let k = 0; k < 3; k++) L.push(pinta(new THREE.BoxGeometry(0.002, 0.05, 0.15).translate(0, 0.03, -0.69).rotateZ(k * 2.094), k ? '#e8e0d0' : '#9c2f24')); return mergeGeometries(L);
}
const eixo = new THREE.Vector3(0, 0, 1), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), um = new THREE.Vector3(1.25, 1.25, 1.25), d = new THREE.Vector3();
export class Flechas {
  constructor(G) { this.G = G; this.l = []; this.o = new THREE.InstancedMesh(geo(), tune(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), 'base'), MAX); this.o.frustumCulled = false; this.o.castShadow = true; this.o.count = 0; G.scene.add(this.o); }
  avulsa() { const m = new THREE.Mesh(this.o.geometry, this.o.material); m.castShadow = true; return m; }
  atirar(p, v, o = {}) { if (this.l.length >= MAX) this.l.splice(Math.max(0, this.l.findIndex((f) => f.presa)), 1); const f = { p: new THREE.Vector3().copy(p), v: new THREE.Vector3().copy(v), a: new THREE.Vector3(), t: 0, dano: 30, ...o }; this.l.push(f); return f; }
  atualizar(dt) {
    const { G } = this, pl = G.pl; this.l = this.l.filter((f) => { f.t += dt; return f.t < (f.presa ? 14 : 7) && !f.fim; }); let n = 0;
    for (const f of this.l) {
      if (f.presa) { if (f.navio?.sumiu) { f.fim = true; continue; } if (f.navio) f.navio.o.localToWorld(f.p.copy(f.loc)); }
      else {
        f.a.copy(f.p); f.v.y -= PESO * dt; f.p.addScaledVector(f.v, dt); const passos = Math.max(1, Math.ceil(f.v.length() * dt / 0.45));
        for (let i = 1; i <= passos && !f.presa && !f.fim; i++) { d.lerpVectors(f.a, f.p, i / passos); this.testar(f, d, pl); }
        if (f.fogo && Math.random() < 0.7) G.fx.flame(f.p.x, f.p.y - 0.1, f.p.z, 0.22);
      }
      if (f.fim) continue; d.copy(f.presa ? f.rumo : f.v).normalize(); q.setFromUnitVectors(eixo, d); if (f.navio) q.premultiply(f.navio.o.quaternion).multiply(f.qi); this.o.setMatrixAt(n++, m4.compose(f.p, q, um));
    }
    this.o.count = n; this.o.instanceMatrix.needsUpdate = true;
  }
  fincar(f, p, navio) { f.presa = true; f.t = 0; f.p.copy(p); f.rumo = f.v.clone().normalize(); if (navio) { f.navio = navio; f.loc = navio.o.worldToLocal(p.clone()); f.rumo.applyQuaternion(navio.o.quaternion.clone().invert()); f.qi = new THREE.Quaternion(); } }
  testar(f, p, pl) {
    const { G } = this, eu = f.dono === 'eu', cena = f.dono === 'cena'; // cena: flecha da luta de outra pessoa, só para ver
    if (cena) { /* não fere ninguém aqui */ } else if (f.dono !== 'pirata') {
      for (const l of [G.fauna?.lista, G.oceano?.lista]) if (l) for (const b of l) if (b.alive && Math.abs(b.pos.x - p.x) < b.E.comp + 1.5 && Math.abs(b.pos.z - p.z) < b.E.comp + 1.5 && b.atinge(p)) { f.fim = true; b.hurt(f.dano * (b.cabeca(p) ? 1.8 : 1), true, f.dono); G.audio.flecha(); return; }
      if (eu) for (const e of G.enemies) if (e.alive && e.state !== 'buried' && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < e.rad + 0.12 && p.y > e.pos.y && p.y < e.pos.y + e.tall) { f.fim = true; e.hurt(f.dano * (p.y > e.pos.y + e.tall * 0.78 ? 1.6 : 1), f.dano > 40); G.audio.flecha(); return; }
    } else if (!pl.dead && Math.hypot(pl.pos.x - p.x, pl.pos.z - p.z) < 0.45 && p.y > pl.pos.y && p.y < pl.pos.y + 1.85) { f.fim = true; pl.hurt(f.dano, { pos: { x: p.x - f.v.x, y: p.y, z: p.z - f.v.z }, tall: 1.9, stagger() {} }, false); return; }
    for (const s of G.frota?.todos || []) if (s !== f.de && s.dentro(p)) { this.fincar(f, p, s); if (!cena) G.frota.flechada(s, f); return; }
    for (const s of G.juntos?.cascos() || []) if (s !== f.de && s.dentro(p)) { this.fincar(f, p, s); G.audio.flecha(); if (s.cor === 'pirata' && !cena && f.dono !== 'pirata') G.juntos.avariar(s, 4 * (1 + (G.save.arcos || 0) * 0.3) * (G.frota.navio.arco || 1)); return; }
    const h = soloAt(p.x, p.z); if (h < 0 && p.y < onda(p.x, p.z)) { if (!f.molhou) { f.molhou = true; f.fogo = false; G.fx.splash(p.x, p.y, p.z); } if (p.y < onda(p.x, p.z) - 0.9) f.fim = true; return; }
    if (p.y < h || tronco(p.x, p.y, p.z)) { this.fincar(f, p); if (Math.hypot(pl.pos.x - p.x, pl.pos.z - p.z) < 40) G.audio.flecha(); }
  }
}
