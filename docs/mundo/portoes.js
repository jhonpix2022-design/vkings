// Os portões dos reinos e quem os guarda: dois guardas fixos na entrada principal e um em cada saída para a mata. Fala com quem entra, cobre quem foge.
import * as THREE from 'three';
import { soloAt, heightAt, slopeAt, dirtAt, addCircle, blocked, semear } from '../world.js';
import { portao } from '../cenario/portao.js'; import * as obras from '../cenario/obras.js';
import { POR_ID } from '../chars/catalogo.js'; import { ACOES_VILA } from '../vila/vila.js';
const R = Math.random, sort = (l) => l[(R() * l.length) | 0], rr = (a, b) => a + R() * (b - a), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), RAIO = 47;
const QUEM = { hrafnvik: ['guerreiros-02', 'guerreiras-16'], skogar: ['guerreiras-22', 'guerreiras-11'], vetrheim: ['guerreiros-17', 'guerreiras-24'], galdrheim: ['guerreiros-27', 'guerreiras-22'], eldmark: ['guerreiros-06', 'guerreiras-11'] };
const NOMES = [['Bjarki', 'Thyra'], ['Hroar', 'Alvhild'], ['Steinn', 'Ragna']];
export const FALA = {
  dia: ['Passe. E deixe a lâmina quieta lá dentro.', '{hora}. O portão de {r} está aberto para quem vem em paz.', 'Vem de longe? A taberna fica perto da praça.'],
  noite: ['Quem vem aí? ...Ah, é você. Entre logo.', 'A mata está viva hoje. Entre, entre!', 'De noite só passa quem tem rosto. Pode ir.'],
  foge: ['Para dentro! Nós seguramos!', 'Atrás de mim! Escudos!', 'Corre! O portão é nosso!'], ferido: ['Isso é sangue seu? A casa de cura fica na praça.'],
  mal: ['Estou de olho em você.', 'Você, aqui de novo? Uma gracinha e dorme na corrente.'], sai: ['Vai para a mata a esta hora? Leve fogo e não pare de andar.', 'Se ouvir uivo, volte. Se ouvir passo debaixo da terra, corra.'],
  oficio: ['Meu turno começa quando o seu sono começa.', 'Por este portão já passou rei, ladrão e uma cabra que mandava nos dois.', 'Quando a trombeta toca três vezes, todo braço vem para cá.', 'De dia eu conto caixas. De noite eu conto olhos no escuro.'],
};
const NOMER = { hrafnvik: 'Hrafnvik', skogar: 'Skógarheim', vetrheim: 'Vetrheim', galdrheim: 'Galdrheim', eldmark: 'Eldmark' };

// ---------- construção: as aberturas da paliçada são as mesmas para todos ----------
function avisos(cen, r, q) { // o quadro dos procurados fica ao lado do portão principal, onde houver chão livre
  const s = Math.sin(q.yaw), c = Math.cos(q.yaw); for (const [x, z] of [[q.vao + 2.2, 3.6], [-q.vao - 2.2, 3.6], [q.vao + 3.4, 4.6], [-q.vao - 3.4, 4.6], [q.vao + 1.6, 6], [-q.vao - 1.6, 6], [q.vao + 1.4, -5], [-q.vao - 1.4, -5], [q.vao + 3, -7], [-q.vao - 3, -7]]) {
    const p = { x: q.x + c * x + s * z, z: q.z - s * x + c * z }, h = soloAt(p.x, p.z); if (h < 0.9 || slopeAt(p.x, p.z) > 0.45 || [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].some(([a, b]) => blocked(p.x + a, h + 1, p.z + b))) continue;
    const o = obras.quadroAvisos(cen), yaw = q.yaw + (z < 0 ? Math.PI : 0) - Math.sign(x) * (z < 0 ? -1 : 1) * 0.45; o.g.position.set(p.x, h, p.z); o.g.rotation.y = yaw; r.portoesG.add(o.g); const e = Math.cos(yaw), f = Math.sin(yaw); for (const k of [-0.6, 0, 0.6]) addCircle(p.x + e * k, p.z - f * k, 0.24); r.cartaz = { x: p.x + f * 1.1, z: p.z + e * 1.1, yaw, folha: o.folha }; return;
  }
}
export function erguerPortoes(G, cen, reinos) {
  const W = G.world; let n = 0; for (const r of reinos) {
    const V = r.V, P = r.porto.entrada; r.portoes = []; semear(9100 + n * 77);
    if (r.cidade?.burgo) { const q = r.em(69.6, 0), d = r.porto.dir; r.portoes.push({ ...q, yaw: Math.atan2(d[0], d[1]), vao: 3.1, main: true, pedra: true }); r.portoesG = new THREE.Group(); G.scene.add(r.portoesG); avisos(cen, r, r.portoes[0]); n++; continue; }
    const seg = [], K = 840; let on = null; const aberto = (a) => { const x = V.x + Math.cos(a) * RAIO, z = V.z + Math.sin(a) * RAIO; return dirtAt(x, z) > 0.12 && soloAt(x, z) > 1.2; }; let ini = 0; while (aberto(ini / K * 6.28318) && ini < K) ini++; for (let k = ini; k <= ini + K; k++) { const a = k / K * 6.28318, d = aberto(a); if (d && !on) on = [a, a]; else if (d) on[1] = a; else if (on) { if ((on[1] - on[0]) * RAIO > 1) seg.push(on); on = null; } }
    const L = seg.map(([a, b]) => { const m = (a + b) / 2; return { x: V.x + Math.cos(m) * RAIO, z: V.z + Math.sin(m) * RAIO, yaw: Math.atan2(Math.cos(m), Math.sin(m)) }; }).sort((a, b) => dist(a, P) - dist(b, P)), grupo = r.portoesG = new THREE.Group(); G.scene.add(grupo);
    L.forEach((q, i) => {
      const main = q.main = i === 0, vao = q.vao = main ? 3 : 2.7, s = Math.sin(q.yaw), c = Math.cos(q.yaw), M = (x, z) => ({ x: q.x + c * x + s * z, z: q.z - s * x + c * z }), alt = (x, z) => { const p = M(x, z); return soloAt(p.x, p.z); };
      const o = portao(cen, alt, { vao, grande: main || (r.id === 'hrafnvik' && Math.abs(q.x) < 20), n: n + i, asa: [2.6, 2.6] }); o.g.position.set(q.x, 0, q.z); o.g.rotation.y = q.yaw; grupo.add(o.g); q.topo = o.topo; for (const [x, z, R0] of o.circ) { const p = M(x, z); addCircle(p.x, p.z, R0); }
      for (const k of [-1, 1]) { const p = M(k * (vao + 1.15), 1.5), t = obras.tocha(cen); t.position.set(p.x, soloAt(p.x, p.z), p.z); grupo.add(t); addCircle(p.x, p.z, 0.2); W.fires.push({ ...p, y: soloAt(p.x, p.z) + 2.7, torch: true, lit: true }); }
      if (main) for (const k of [-1, 1]) { const p = M(k * (vao + 2.3), 0.9), e = obras.estandarte(cen, r.I.cor || '#2c2a33', 6); e.position.set(p.x, soloAt(p.x, p.z), p.z); e.rotation.y = q.yaw; grupo.add(e); addCircle(p.x, p.z, 0.15); }
      r.portoes.push(q);
    }); if (r.portoes[0]) avisos(cen, r, r.portoes[0]); n++;
  }
  for (const r of reinos) if (r.portoesG) r.portoesG.regiao = true; const quadro = W.quadro; W.quadro = (p, f) => { quadro(p, f); for (const r of reinos) if (r.portoesG) r.portoesG.visible = dist(p, r.V) < 330; };
}

// ---------- os guardas ----------
export class Portoes {
  constructor(G, M) { Object.assign(this, { G, M, t: 0, feito: new WeakSet(), falou: new Map() }); G.portoes = this; }
  postos(v) { // onde cada guarda fica, fora do portão, sem tapar o caminho
    const L = []; for (const q of v.r.portoes || []) { const s = Math.sin(q.yaw), c = Math.cos(q.yaw), M = (x, z) => ({ x: q.x + c * x + s * z, z: q.z - s * x + c * z }); for (const k of q.main ? [-1, 1] : [1]) { let p = null; for (const [x, z] of [[q.vao - 0.75, 1.7], [q.vao - 0.75, 2.6], [q.vao - 1.1, 3.4], [q.vao - 0.9, -3.4]]) { const a = M(k * x, z); if (!blocked(a.x, heightAt(a.x, a.z) + 1, a.z) && soloAt(a.x, a.z) > 0.6) { p = a; break; } } if (p) L.push({ tipo: 'portao', ...p, yaw: q.yaw, acoes: ['parado', 'parado', 'ouve', 'cintura'], guarda: true, dono: null, q }); } } return L;
  }
  async povoar(v) {
    if (this.feito.has(v)) return; this.feito.add(v); const { G } = this, r = v.r, L = this.postos(v), ids = QUEM[r.id].filter((i) => v.sis.corpoDe(i)); if (!ids.length) return; v.F = { ...v.F, OFICIO: { ...v.F.OFICIO, portao: FALA.oficio } }; const conta = {};
    try {
      for (const id of new Set(ids)) { (v.guardas ||= new Set()).add(id); await v.lote(id, 2); await new Promise((ok) => setTimeout(ok, 0)); }
      for (let i = 0; i < L.length; i++) { const p = L[i], id = ids[i % ids.length], f = POR_ID.get(id), chave = `${r.id}:portao${i}`, k = conta[id] = (conta[id] ?? -1) + 1, nome = k || G.reinos.some((o) => o.id !== r.id && QUEM[o.id].includes(id) && o.id < r.id) ? NOMES[(i + r.id.length) % 3][f.sexo === 'f' ? 1 : 0] : f.nome.split(' ')[0];
        const n = v.novo(id, 0, 0, { chave, nome, nomeTodo: `${nome}, guarda do portão`, guarda: true, portao: p, trab: 'portao', oficio: 'portao', sx: f.sexo, mem: G.save.mem?.[chave] || [0, 0, 0], hp: 100, fase: 'livre', passo: 'caminhada', ritmo: 1.3, esc: 1, alvoV: new THREE.Vector3(), prazo: 0, sauda: -99, modo: 'vila' }); n.v = 0; v.postos.push(p); v.tomarPosto(n, p, rr(60, 120), true); }
      for (const id of new Set(ids)) { const n = v.npcs.find((x) => x.id === id && x.portao), p = await v.sis.criar(id, { nivel: 2 }); v.vestiu(n, p); for (const a of ACOES_VILA) { await p.preparar(a); await new Promise((ok) => setTimeout(ok, 0)); } v.guardar(id, p); }
    } catch (e) { console.warn('Guardas do portão:', e); }
  }
  diz(v, n, l, o) { v.dizer(n, v.trocar(sort(l).replaceAll('{r}', NOMER[v.r.id]), n), o); }
  opcoes(n, v) {
    if (!n.portao) return []; const noite = (this.G.hora || 0) > 2.3; return [{ t: 'O que há lá fora?', f: () => this.G.lacos.dialogo(v, n, 'O que há depois do portão?', noite ? ['Lobos em bando e gente que mata por moeda. Fique perto do fogo.', 'De noite a mata não tem dono. Aqui dentro tem: somos nós.'] : this.G.cerco?.vira(v.r.id) ? ['Vi fumaça onde não mora ninguém. Durma com a arma perto.', 'Os corvos estão calados. Isso nunca é bom.'] : ['De dia, caçadores e mercadores. Quando a luz cair, volte para dentro.', 'Estrada limpa até onde eu vejo. Eu não vejo longe.'], { humor: 0.2, gesto: 'aponta', fim: () => v.marcar(n, 1) }) }];
  }
  atualizar(dt) {
    if ((this.t += dt) < 0.35) return; this.t = 0; const { G } = this, v = G.vila, pl = G.pl; if (!v?.r?.portoes || !v.npcs.length || G.mode !== 'play') return; const p = pl.pos;
    if (!this.feito.has(v) && this.M.completo && (v.pronta || v.r.id === 'hrafnvik') && dist(p, v.centro) < 260) this.povoar(v); if (pl.dead || v.papo || v.crime.n || G.cerco?.em(v)) return;
    for (const n of v.npcs) { if (!n.portao || n.sua || n.fase === 'caido' || n.falaAte > v.t) continue; const d = dist(n, p); if (d > 11) continue; const q = n.portao.q, fora = (p.x - q.x) * Math.sin(q.yaw) + (p.z - q.z) * Math.cos(q.yaw) > 0, noite = (G.hora || 0) > 2.3, cacado = G.enemies.some((e) => e.alive && ['chase', 'attack'].includes(e.state) && dist(e.pos, p) < 20) || (G.fauna?.hostis() || []).some((b) => b.F && b.dist < 20), k = q.x + ',' + q.z, u = this.falou.get(k) || -99;
      if (cacado && fora) { if (v.t - (q.gritou || -99) > 25) { q.gritou = v.t; this.falou.set(k, v.t); this.diz(v, n, FALA.foge, { prio: 4, humor: -0.8 }); } return; }
      if (v.t - u < 80 || d > 7.5) continue; this.falou.set(k, v.t); n.notaAte = v.t + 4; const mal = v.rel(n) < -25 || G.lacos.fama(v.r.id) < -20; this.diz(v, n, mal ? FALA.mal : pl.hp < pl.maxHp * 0.35 ? FALA.ferido : !fora && noite ? FALA.sai : noite ? FALA.noite : FALA.dia, { prio: 1, humor: mal ? -0.8 : 0.4 }); if (!mal) v.gesto(n, noite ? 'aponta' : 'reverencia'); return; }
  }
}
