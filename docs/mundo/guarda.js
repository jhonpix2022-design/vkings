// Guarda da partida: grava sozinha, lembra onde você parou, avisa quando o navegador não deixa guardar e não deixa um erro congelar a tela nem prender o jogador.
import { heightAt, blocked } from '../world.js'; import { BOLSA } from './mundo.js';
const $ = (s) => document.querySelector(s), CADA = 20, NUVEM = 180;
// valor de tipo errado (gravação estragada) volta ao padrão; vazio fica como está, para o resto do jogo completar
const acertar = (o, base) => { for (const k in base) { const v = o[k], d = base[k]; if (v === null || v === undefined || d === null) continue; if (typeof d === 'number') { if (typeof v !== 'boolean' && !Number.isFinite(v)) o[k] = Number.isFinite(+v) && typeof v === 'string' ? +v : d; } else if (typeof d === 'object' && (typeof v !== 'object' || Array.isArray(v) !== Array.isArray(d))) o[k] = structuredClone(d); } };
export class Guarda {
  constructor(G, { gravar, keep, paineis }) {
    Object.assign(this, { G, gravar, keep, paineis, t: 0, nT: 0, vT: 0, visto: new Map(), escuro: 0, caido: 0, bom: null }); G.guarda = this;
    addEventListener('pagehide', () => { if (this.jogando) this.gravar(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && this.jogando) this.gravar(); }); // fechou a aba no meio de um painel
    $('#c').addEventListener('webglcontextlost', (e) => this.semVideo(e));
  }
  semVideo(e) { // a placa de vídeo soltou o jogo (falta de memória, aparelho dormindo): guarda e reabre no mesmo lugar
    e.preventDefault(); const { G } = this; if (this.reabrindo) return; this.reabrindo = 1; if (this.jogando) this.gravar(); G.manual = true; let L = []; try { L = (JSON.parse(sessionStorage.getItem('vk-video')) || []).filter((t) => Date.now() - t < 180000); sessionStorage.setItem('vk-video', JSON.stringify([...L, Date.now()])); } catch { L = [1, 1, 1]; }
    const p = document.createElement('p'), sozinho = L.length < 3; p.setAttribute('role', 'alert'); p.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;place-content:center;justify-items:center;gap:14px;padding:24px;margin:0;background:#0a0f14f2;color:#f2e8d5;font-size:20px;text-align:center'; p.textContent = sozinho ? 'O vídeo do aparelho parou. Sua saga está guardada; reabrindo...' : 'O vídeo do aparelho parou de novo. Sua saga está guardada. Feche outros programas e abas antes de continuar.'; if (sozinho) setTimeout(() => location.reload(), 2500); else { const b = document.createElement('button'); b.className = 'main'; b.textContent = 'Reabrir o jogo'; b.onclick = () => location.reload(); p.append(b); } document.exitPointerLock?.(); document.body.append(p);
  }
  get jogando() { const { G } = this; return !!G.began && !!G.mundo?.pronto && (G.mode === 'play' || G.mode === 'chegada' || this.paineis.includes(G.mode)); }

  // ---------- onde você parou ----------
  anotar() { // chamado antes de cada gravação; no mar e em Valhalla vale o porto
    const { G } = this, p = G.pl, M = G.mundo, s = G.save; if (!p || !M?.pronto || !G.began) return; const C = G.casas; if (C?.indo || C?.saindo || Math.abs(p.pos.x) > 2400) { if (!C?.ativo || C.indo || C.saindo) return; } const q = C?.ativo ? C.volta : p.pos; if (p.dead || M.caindo || G.valhalla?.ativo || G.valhalla?.indo || M.noMar() || !q || !C?.ativo && (!Number.isFinite(p.pos.y) || heightAt(q.x, q.z) < 0.5)) { s.lugar = null; return; }
    const yaw = C?.ativo ? q.yaw : p.yaw; s.lugar = { x: +q.x.toFixed(1), z: +q.z.toFixed(1), yaw: +(yaw % 6.2832).toFixed(2), r: M.casa };
  }
  voltar() { // depois de abrir a saga
    const { G } = this, l = G.save.lugar, p = G.pl, r = G.mundo.bolsa.reino || 'hrafnvik'; if (!l || l.r !== r || G.historia?.quieto || ![l.x, l.z, l.yaw].every(Number.isFinite)) return; const livre = (x, z) => { const h = heightAt(x, z); return h > 0.5 && !blocked(x, h + 1, z); };
    for (let i = 0; i < 40; i++) { const a = i * 2.4, d = i * 0.12, x = l.x + Math.sin(a) * d, z = l.z + Math.cos(a) * d; if (!livre(x, z)) continue; p.place(x, z); p.yaw = l.yaw; G.cam.yaw = l.yaw + Math.PI; G.cam.at.copy(p.pos).y += 1.6; G.mundo.casa = l.r; return; }
  }
  // uma saga que não abre (gravação antiga com defeito) nunca pode trancar o jogo: a original fica de reserva e o que é essencial continua
  abrir(aplicar, branco) {
    const s = this.G.save, z = branco(); if (s.bolsa && (typeof s.bolsa !== 'object' || Array.isArray(s.bolsa))) delete s.bolsa; for (const k of ['kills', 'time', 'honra']) s[k] ??= z[k]; acertar(s, z); if (s.bolsa) { acertar(s.bolsa, BOLSA); if (s.bolsa.reino && !this.G.reinos?.some((r) => r.id === s.bolsa.reino)) s.bolsa.reino = null; }
    try { aplicar(); } catch (e) { const { G } = this, v = G.save, b = v.bolsa || {}, n = (x) => (Number.isFinite(x) && x > 0 ? x : 0); console.error('Saga com defeito:', e); try { localStorage.setItem('hrafnvik.reserva.defeito', JSON.stringify(v)); } catch { /* sem espaço */ }
      G.save = { ...branco(), lit: Array.isArray(v.lit) ? [...new Set(v.lit.filter((i) => [0, 1, 2].includes(i)))] : [], won: !!v.won, kills: n(v.kills), time: n(v.time), honra: Number.isFinite(v.honra) ? v.honra : 0 }; const q = G.mundo.bolsa; q.ouro = Math.max(25, n(b.ouro) | 0); q.flechas = Math.max(15, n(b.flechas) | 0); aplicar(); this.refez = 1; }
  }

  // ---------- erros ----------
  tropecou(e, onde) { const k = onde + String(e?.message || e), n = (this.visto.get(k) || 0) + 1; this.visto.set(k, n); if (n === 1) console.error(`Falha em ${onde}:`, e); return n; } // cada defeito é contado uma vez só no console
  cercar(L) { // um sistema com defeito não derruba os outros: câmera, controles e gravação continuam
    for (const [nome, o] of Object.entries(L)) { const f = o?.atualizar; if (typeof f !== 'function' || Object.hasOwn(o, 'atualizar')) continue; o.atualizar = (...a) => { try { return f.apply(o, a); } catch (e) { this.tropecou(e, nome); } }; }
  }
  tenta(onde, f, x) { try { f(x); } catch (e) { this.tropecou(e, onde); } }
  passo(f, raw) { this.tenta('quadro', f, raw); }

  // ---------- a cada quadro ----------
  quadro(dt) {
    const { G } = this; if (!this.jogando) return; if ((this.t += dt) > CADA) { this.t = 0; if ((this.nT += CADA) >= NUVEM) { this.nT = 0; this.keep(); } else this.gravar(); } if ((this.vT += dt) < 0.5) return; this.vT = 0;
    const p = G.pl, q = p.pos; if (!Number.isFinite(q.x + q.y + q.z)) { console.error('Posição perdida'); const b = this.bom || G.reinos[0].porto.entrada; p.v.set(0, 0, 0); p.place(b.x, b.z); if (this.bom) q.y = this.bom.y; } else if (p.ground && !p.dead) this.bom = { x: q.x, y: q.y, z: q.z };
    if (this.refez === 1 && G.mode === 'play') { this.refez = 2; G.hud.toast('Parte da saga antiga não abriu', 'Fogueiras, ouro e honra foram mantidos', 7); }
    this.escuro = $('#breu').classList.contains('on') && G.mode !== 'chegada' /* essa espera tem prazo próprio */ ? this.escuro + 0.5 : 0; this.caido = p.dead && !G.valhalla?.indo && !G.mundo.caindo ? this.caido + 0.5 : 0; if (this.escuro > 25 || this.caido > 15) this.soltar();
  }
  soltar() { // a tela ficou preta ou o herói ficou no chão tempo demais: devolve o controle
    const { G } = this, M = G.mundo; console.error('Destravado', this.escuro, this.caido); this.escuro = this.caido = 0; M.caindo = false; G.frota.manobra = false; for (const o of [G.casas, G.valhalla]) if (o) o.indo = o.saindo = o.dormindo = false; if (G.pl.dead) { G.valhalla?.desligar(); G.renascer(); } $('#breu').classList.remove('on', 'ja');
  }
}
