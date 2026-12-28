// Travar a mira num inimigo: a câmera o mantém à vista, o escudo e os golpes vão para ele. Tab no teclado, direcional direito no controle, botão Mira no celular.
import * as THREE from 'three';
const FORA = ['buried', 'dead', 'back', 'rende', 'foge'], SERVE = ['move', 'block', 'attack', 'dodge', 'hit', 'arco', 'gesto', 'use', 'cheer'], ang = (d) => Math.atan2(Math.sin(d), Math.cos(d)), v = new THREE.Vector3();
export class Trava {
  constructor(G, touch) {
    Object.assign(this, { G, touch, alvo: null, manual: false, t: 0, luta: false }); G.trava = this; const m = this.marca = document.createElement('i'); m.id = 'trava'; document.querySelector('#pops').append(m);
    if (touch) { const b = this.botao = document.createElement('button'); b.dataset.k = 'trava'; b.textContent = 'Mira'; b.onpointerdown = (e) => { e.preventDefault(); this.trocar(); }; document.querySelector('#touch').append(b); }
  }
  dist(e) { return Math.hypot(e.pos.x - this.G.pl.pos.x, e.pos.z - this.G.pl.pos.z); }
  serve(e, d = 17) { return !!e && e.alive && !e.gone && !FORA.includes(e.state) && this.dist(e) < d && Math.abs(e.pos.y - this.G.pl.pos.y) < 6; }
  lista(d) { const { G } = this; return [...G.enemies, ...(G.fauna?.hostis() || [])].filter((e) => this.serve(e, d)); }
  desvio(e) { const p = this.G.pl.pos; return ang(Math.atan2(p.x - e.pos.x, p.z - e.pos.z) - this.G.cam.yaw); } // quanto falta girar para o inimigo ficar no meio da tela
  achar(d = 16, abre = 9) { let m = null, mk = 1e9; for (const e of this.lista(d)) { const a = Math.abs(this.desvio(e)), k = this.dist(e) + a * 5 + (e.state === 'idle' ? 6 : 0); if (a < abre && k < mk) { mk = k; m = e; } } return m; }
  soltar() { this.alvo = null; this.marca.style.opacity = 0; this.botao?.classList.remove('on'); }
  trocar() { if (this.alvo) return this.soltar(); const e = SERVE.includes(this.G.pl.state) && this.achar(); if (e) { this.alvo = e; this.G.audio.tone?.(900, 1250, 0.07, 0.08, 'sine'); this.botao?.classList.add('on'); } }
  frente() { // para onde o escudo aponta: o alvo travado; no toque, também quem está mais perto
    const e = this.alvo || (this.touch ? this.lista(5).sort((a, b) => this.dist(a) - this.dist(b))[0] : null), p = this.G.pl.pos; return e ? Math.atan2(e.pos.x - p.x, e.pos.z - p.z) : null;
  }
  quadro(dt) {
    const { G } = this, pl = G.pl; if (G.input.take('trava') && G.mode === 'play') this.trocar(); if (this.alvo && (G.mode !== 'play' || !SERVE.includes(pl.state) || G.vila?.papo)) this.soltar();
    if ((this.t -= dt) < 0) { this.t = 0.3; const luta = SERVE.includes(pl.state) && this.lista(13).some((e) => e.state !== 'idle'); if (luta !== this.luta) { this.luta = luta; document.body.classList.toggle('luta', luta); } if (luta && !G.save.dicaMira && G.save.kills > 1 && !G.controle?.ativo) { G.save.dicaMira = 1; G.hud.nota(this.touch ? 'Toque em Mira para não perder o inimigo de vista' : 'Tab trava a mira no inimigo', true); } }
    let e = this.alvo; if (!e) return; if (!this.serve(e, 21)) { const caiu = !e.alive; this.alvo = null; e = caiu ? this.achar(10) : null; if (!e || e.state === 'idle') return this.soltar(); this.alvo = e; }
    if (G.time - (G.cam.mexeu ?? -9) < 0.3) { this.mexeu = true; return; } // você olhou para outro lado: fica com quem estiver no meio da tela
    if (this.mexeu) { this.mexeu = false; if (Math.abs(this.desvio(e)) > 0.45) { const o = this.achar(16, 0.5); if (o) this.alvo = e = o; } }
    if (pl.state !== 'arco' && this.dist(e) > 0.6) { const f = this.desvio(e); G.cam.yaw += f * (1 - Math.exp(-dt * (Math.abs(f) > 0.6 ? 6 : 3.5))); }
  }
  desenhar(camera) { // o losango acompanha o peito do inimigo
    const e = this.alvo; if (!e) return; v.set(e.pos.x, e.pos.y + e.tall * 0.62, e.pos.z).project(camera); const s = this.marca.style; if (v.z > 1) { s.opacity = 0; return; } s.opacity = 1; s.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px) translate(-50%,-50%) rotate(45deg)`;
  }
}
