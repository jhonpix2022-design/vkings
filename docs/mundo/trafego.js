// Quem mais navega: mercadores, viajantes e pescadores. Cruzam as rotas, cumprimentam, negociam e socorrem quem está na água.
import { ILHAS, soloAt, clamp } from '../world.js';
import { SAUDA, NOMES } from './falas-mar.js';
const R = Math.random, rr = (a, b) => a + R() * (b - a), sort = (l) => l[(R() * l.length) | 0], dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), REINOS = ['hrafnvik', 'skogar', 'vetrheim', 'eldmark', 'galdrheim'];
export const VELAS_MAR = { v0: ['#e8d9b0', '#7a3b1e'], v1: ['#dfe6e2', '#2e5b6b'], v2: ['#f0d9a0', '#4d5a2a'], v3: ['#efe4d2', '#6b2b45'], v4: ['#d8c9a8', '#a86a1c'], v5: ['#eef0ea', '#33415e'] };
export class Trafego {
  constructor(F, touch) {
    Object.assign(this, { F, G: F.G, l: [], t: 0, falaT: 0 }); const nv = touch ? 5 : 10, np = touch ? 8 : 14;
    for (let i = 0; i < nv; i++) { const m = F.novo('navio', i % 3 === 1 ? 'mercador' : 'viajante', { vela: 'v' + i % 6, semPiso: true }); m.rota = this.rota(); m.k0 = 0; m.passo = 0; m.ritmoV = rr(0.5, 0.72); this.nomear(m, i); m.por(9000 + i * 60, 9000, 0); this.l.push(m); }
    for (let i = 0; i < np; i++) { const m = F.novo('bote', 'pescador', { semPiso: true }); this.nomear(m, i); m.por(9000 + i * 30, 8800, 0); this.l.push(m); }
    for (const m of F.mercadores) { this.nomear(m, 4); this.l.push(m); }
  }
  nomear(m, i) { const L = NOMES[m.cor]; m.dono = { nome: L[i % L.length], chave: 'mar-' + m.cor + i, mem: [0, 0, 0], sx: /a /.test(L[i % L.length]) || /ã /.test(L[i % L.length]) ? 'f' : 'm', x: 0, y: 0, z: 0 }; }
  rota() { const l = [...REINOS].sort(() => R() - 0.5); return l.slice(0, 3); }
  livre(x, z, f) { return soloAt(x, z) < f && soloAt(x + 14, z) < f && soloAt(x - 14, z) < f && soloAt(x, z + 14) < f && soloAt(x, z - 14) < f && !this.F.todos.some((s) => s.o.visible && Math.hypot(s.x - x, s.z - z) < 26); }
  realocar(m, c, r0, r1) { for (let k = 0; k < 20; k++) { const a = R() * 6.28, d = rr(r0, r1), x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d; if (!this.livre(x, z, m.grande ? -6 : -3.5)) continue; m.por(x, z, R() * 6.28); m.o.visible = true; return true; } return false; }
  atualizar(dt, c) {
    this.t += dt; const { G, F } = this, foco = G.mode === 'title' ? c : G.pl.pos, longe = Math.min(...ILHAS.map((I) => dist(I, foco)));
    for (const m of this.l) {
      const d = dist(m, foco), novo = m.x > 5000; if (F.mercadores.includes(m)) { this.saudar(m, d); continue; }
      if (m.grande) { if ((d > 640 || novo) && this.t > (m.prox || 0)) { m.prox = this.t + 3; if (this.realocar(m, foco, novo ? 170 : 400, novo ? 520 : 560)) { const a = Math.atan2(foco.x - m.x, foco.z - m.z) + rr(-0.35, 0.35), q = { x: m.x + Math.sin(a) * d * 0 + Math.sin(a) * 420, z: m.z + Math.cos(a) * 420 }; m.yaw = a; m.v = 7; m.passa = longe > 200 && soloAt(q.x, q.z) < -5 ? q : null; m.rota = this.rota(); m.k = 1; m.kr = 0; } } if (m.x < 5000) F.rotaDe(m, dt); }
      else { if ((d > (longe > 230 ? 330 : 420) || novo) && this.t > (m.prox || 0)) { m.prox = this.t + 2.5; this.realocar(m, foco, longe > 230 ? 90 : 120, longe > 230 ? 290 : 330); m.ancora = { x: m.x, z: m.z }; m.ate = this.t + rr(5, 30); m.pesca = true; } if (m.x < 5000) this.pescar(m, dt); }
      this.saudar(m, d);
    }
  }
  pescar(m, dt) { // fica no lugar puxando a rede; de vez em quando rema para outro ponto
    if (this.t > m.ate) { m.pesca = !m.pesca && !this.F.bravo; m.ate = this.t + (m.pesca ? rr(25, 60) : rr(8, 16)); if (!m.pesca) for (let k = 0; k < 8; k++) { const a = R() * 6.28, x = m.x + Math.sin(a) * 40, z = m.z + Math.cos(a) * 40; if (soloAt(x, z) < -3.5) { m.rumo = a; break; } } } if (this.F.bravo && m.pesca) { m.pesca = false; m.ate = this.t + 12; } if (m.perto > 330) return; const n = this.F.bordo; let a = m.rumo ?? m.yaw, foge = n && dist(n, m) < 11 && Math.abs(n.v) > 3; if (foge) a = Math.atan2(m.x - n.x, m.z - n.z);
    const s = soloAt(m.x + Math.sin(m.yaw) * 12, m.z + Math.cos(m.yaw) * 12); if (s > -2.2) { a = m.yaw + 1.4; m.rumo = a; } const e = Math.atan2(Math.sin(a - m.yaw), Math.cos(a - m.yaw)); m.pano = m.pesca && !foge ? 0 : 0.42; m.leme = m.pano ? clamp(e * 1.5, -1, 1) : 0; m.navegar(dt);
    if (m.pesca && m.perto < 60 && R() < dt * 0.7) { const p = m.ponto(1.3, 0, 0.4); this.G.fx.splash(p.x, p.y + 0.2, p.z); }
  }
  saudar(m, d) { // cumprimento de passagem
    const { G, F } = this; if (d > 34 || !m.o.visible || m.afundando) return; Object.assign(m.dono, { x: m.x, y: m.y, z: m.z }); if (G.mode !== 'play' || this.t < this.falaT || this.t < (m.falouT || 0) || F.piratas.length || !(F.bordo || G.pl.molhado)) return; m.falouT = this.t + 90; this.falaT = this.t + 9; m.acena = G.time + 3; this.dizer(m, sort(SAUDA[m.cor]));
  }
  dizer(m, s) { const { G } = this, n = 1.6 + s.length * 0.055; G.hud.legenda(m.dono.nome, s.replaceAll('{navio}', G.frota.bordo?.S?.nome || 'bote'), n); G.audio.voz(m.dono.sx, n - 0.4, 0.8, m.dono.nome.length); }
  perto(p, r) { let q = null, md = r; for (const m of this.l) if (m.o.visible && !m.afundando) { const d = m.encosto(p); if (d < md) { md = d; q = m; } } return q; }
  falar(m) { // negócio de convés a convés
    const { G } = this, M = G.mundo; m.acena = G.time + 3; m.espera = Math.max(m.espera || 0, 12); m.falouT = this.t + 90; if (this.F.bordo) this.F.bordo.pano = 0; if (m.cor === 'pescador') return M.balcao(m.dono, () => M.itensPesca(false)); if (m.cor === 'mercador') return M.balcao(m.dono, () => [...M.itens(), ...M.itensPesca(false)]);
    const O = G.oceano, p = G.pl.pos, rumo = (q) => ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste'][Math.round(((Math.atan2(q.x - p.x, -(q.z - p.z)) * 57.3 + 360) % 360) / 45) % 8], t = O.lista.filter((b) => b.alive && !b.seco && ['tubarao', 'orca', 'baleia'].includes(b.esp) && b.dist < 240).sort((a, b) => a.dist - b.dist)[0], c = O.cardumes.filter((k) => dist(k, p) < 120).sort((a, b) => dist(a, p) - dist(b, p))[0], L = []; if (t) L.push(`Vi ${{ tubarao: 'um tubarão', orca: 'orcas', baleia: 'uma baleia' }[t.esp]} a ${rumo(t.pos)} daqui.`); if (c) L.push(`Tem um cardume a ${rumo(c)}. Jogue a rede lá.`); L.push(...SAUDA.viajante.slice(1, 3)); if (!m.deu && R() < 0.4) { m.deu = 1; this.dizer(m, 'Tome isto. No mar a gente se ajuda.'); setTimeout(() => M.ganhar(12, `Presente de ${m.dono.nome}`), 1800); } else this.dizer(m, sort(L));
  }
}
