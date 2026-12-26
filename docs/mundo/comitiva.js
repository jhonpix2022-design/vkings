// Viajantes entre reinos: comitivas com cavalo de carga que chegam pelo porto, armam negócio na praça, regateiam, contam novidades e seguem viagem.
import * as THREE from 'three';
import { heightAt, dirtAt, collide } from '../world.js';
import { Obra, viga, mover, pintar } from '../cenario/formas.js'; import { Cavalo } from './montaria.js';
import { POR_ID } from '../chars/catalogo.js'; import { ACOES_VILA } from '../vila/vila.js';
const R = Math.random, rr = (a, b) => a + R() * (b - a), sort = (l) => l[(R() * l.length) | 0], dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), ang = (d) => Math.atan2(Math.sin(d), Math.cos(d));
const NOMER = { hrafnvik: 'Hrafnvik', skogar: 'Skógarheim', vetrheim: 'Vetrheim', galdrheim: 'Galdrheim', eldmark: 'Eldmark' }, LUGAR = Object.keys(NOMER);
// o que cada reino produz: [chave, nome, preço de casa]
export const CARGA = { hrafnvik: [['prata', 'Prata de Hrafnvik', 34], ['bacalhau', 'Bacalhau seco', 9]], skogar: [['ambar', 'Âmbar da mata', 28], ['mel', 'Mel de Skógarheim', 11]], vetrheim: [['marfim', 'Marfim de morsa', 38], ['gelo', 'Pele do gelo', 20]], galdrheim: [['vidro', 'Vidro azul', 32], ['tinta', 'Tinta rúnica', 16]], eldmark: [['obsidiana', 'Obsidiana', 26], ['aco', 'Aço do vulcão', 44]] };
const BEM = {}; for (const r in CARGA) for (const [k, n, p] of CARGA[r]) BEM[k] = { k, n, p, r };
const LIMITE = 12;
// [quem lidera, quem protege, segundo viajante]
const QUEM = { hrafnvik: ['arqueiros-08', 'guerreiros-11', 'arqueiros-07'], skogar: ['arqueiros-18', 'guerreiros-26', 'arqueiros-21'], vetrheim: ['arqueiros-02', 'guerreiras-13', 'arqueiros-05'], galdrheim: ['arqueiros-29', 'guerreiras-28', 'arqueiros-18'], eldmark: ['arqueiros-16', 'guerreiras-29', 'arqueiros-21'] };
const FALA = {
  oficio: ['Compro barato onde sobra, vendo caro onde falta. O resto é estrada.', 'Cinco reinos, cinco jeitos de pesar a mesma prata.', 'O cavalo carrega a carga. Eu carrego a preocupação.'],
  pede: ['Esse preço é para rei. Faça um para mim.', 'Baixe um pouco e eu levo mais de um.', 'Já vi mais barato no porto.'],
  sim: ['Você aperta como nó de marinheiro. Está bem, um quinto a menos.', 'Pela sua fama e pela minha pressa: faço mais barato.'], nao: ['Eu desci uma geleira com isto nas costas. O preço é esse.', 'Mais barato que isso, só roubado.'], ofende: ['Agora ficou mais caro. Continue falando.', 'Meu cavalo riu da sua oferta. Subiu o preço.'],
};

export class Comitivas {
  constructor(G, M, touch) { Object.assign(this, { G, M, touch, t: 0, feito: new WeakSet(), cav: new Map() }); G.comitivas = this; }
  // ---------- preços: mudam por reino e por dia, iguais para todos no mesmo dia ----------
  preco(k, r) { const b = BEM[k], dia = Math.floor((this.G.save.time || 0) / 700); let h = 7; for (const c of k + r + dia) h = (h * 31 + c.charCodeAt(0)) >>> 0; const v = 0.86 + (h % 1000) / 1000 * 0.32; if (b.r === r) return Math.max(1, Math.round(b.p * (0.9 + (h % 97) / 97 * 0.15))); const longe = 1.35 + (Math.abs(LUGAR.indexOf(r) - LUGAR.indexOf(b.r)) % 3) * 0.17; return Math.max(2, Math.round(b.p * longe * v * (this.G.cerco?.saqueado(r) ? 1.25 : 1))); }
  get carga() { return this.M.bolsa.carga ||= {}; }
  get cheia() { return Object.values(this.carga).reduce((s, n) => s + n, 0); }
  get cabe() { return LIMITE + (this.G.frota.temNavio() ? 12 : 0); }
  linhas(vende, r, mult = 1, compraFora = 0.8) { // linhas do balcão: o que ele vende e o que aceita comprar
    const b = this.M.bolsa, C = this.carga, L = []; for (const k of vende) { const q = BEM[k], p = Math.max(1, Math.round(this.preco(k, r) * mult)); if (this.cheia < this.cabe) L.push({ nome: q.n, desc: `de ${NOMER[q.r]}. Carga ${this.cheia} de ${this.cabe}, você leva ${C[k] || 0}`, ouro: -p, f: () => { C[k] = (C[k] || 0) + 1; } }); }
    for (const k in C) { if (!C[k] || !BEM[k] || vende.includes(k) || BEM[k].r === r) continue; const p = Math.max(1, Math.round(this.preco(k, r) * compraFora)); L.push({ nome: `Vender ${BEM[k].n}`, desc: `você tem ${C[k]}. Aqui vem de longe`, ouro: p, f: () => { C[k]--; b.ouro += p; } }); if (C[k] > 2) { const n = C[k]; L.push({ nome: `Vender tudo: ${BEM[k].n}`, desc: `${n} de uma vez`, ouro: p * n, f: () => { b.ouro += p * n; C[k] = 0; } }); } } return L;
  }
  daLoja(r) { return this.linhas(CARGA[r].map((x) => x[0]), r, this.G.lacos.mult(), 0.8); }
  vender(n) { const r = this.M.casa; return this.linhas(CARGA[n.origem].map((x) => x[0]), r, n.trato || 1, 0.9); }
  opcoes(n, v) {
    if (!n.origem) return []; const L = [], { G } = this;
    if (!n.regateou) L.push({ t: 'Pechinchar', f: () => { n.regateou = true; const x = R() + Math.max(-0.25, Math.min(0.3, v.rel(n) / 150)), k = x > 0.45 ? 'sim' : x > 0.18 ? 'nao' : 'ofende'; G.lacos.dialogo(v, n, sort(FALA.pede), sort(FALA[k]), { humor: k === 'sim' ? 0.9 : k === 'nao' ? 0 : -0.7, gesto: k === 'sim' ? 'reverencia' : 'fora', fim: () => { n.trato = k === 'sim' ? 0.8 : k === 'nao' ? 1 : 1.15; if (k !== 'nao') G.hud.nota(k === 'sim' ? 'Preço 20% menor nesta comitiva' : 'Preço 15% maior nesta comitiva', k === 'sim'); } }); } });
    L.push({ t: 'Que notícias você traz?', f: () => G.lacos.dialogo(v, n, 'O que se conta pelos outros reinos?', this.noticia(n), { humor: 0.4, fim: () => v.marcar(n, 2) }) }); return L;
  }
  noticia(n) { // dica verdadeira de comércio, ou de guerra
    const { G } = this, aqui = this.M.casa, l = G.cerco?.longe; if (l) return `${NOMER[l.r]} está sob ataque. Se tem navio e coragem, vá agora.`; const s = LUGAR.find((r) => r !== aqui && G.cerco?.saqueado(r)); if (s && R() < 0.5) return `${NOMER[s]} foi saqueado. Lá pagam caro por qualquer coisa que chegue inteira.`;
    let m = null; for (const k of [...CARGA[aqui], ...CARGA[n.origem]].map((x) => x[0])) for (const r of LUGAR) { if (r === aqui || BEM[k].r === r) continue; const g = this.preco(k, r) * 0.8 / this.preco(k, aqui); if (!m || g > m.g) m = { g, k, r }; } return `Leve ${BEM[m.k].n.toLowerCase().replace(/hrafnvik|skógarheim/g, (x) => x[0].toUpperCase() + x.slice(1))} para ${NOMER[m.r]}. Hoje pagam ${Math.round(this.preco(m.k, m.r) * 0.8)} de ouro por peça.`;
  }
  // ---------- chegada ao reino ----------
  ponto(v) { // um canto aberto da praça, com lugar para o cavalo
    if (v.feiraLivre) return v.feiraLivre; const V = v.centro, L = [], livre = (x, z) => { const k = v.mapa.cel(x, z); return k >= 0 && !v.mapa.b[k]; }; for (let i = 0; i < 700 && L.length < 6; i++) { const a = R() * 6.28, d = rr(7, 21), x = V.x + Math.sin(a) * d, z = V.z + Math.cos(a) * d; if (![[0, 0], [1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3], [2, 1.6], [-2, -1.6], [2, -1.6], [-2, 1.6]].every(([u, w]) => livre(x + u, z + w)) || (i < 450 && dirtAt(x, z) < 0.3)) continue; if (v.postos.some((p) => dist(p, { x, z }) < 2.3) || L.some((q) => dist(q, { x, z }) < 5)) continue; L.push({ x, z, yaw: Math.atan2(V.x - x, V.z - z) }); } return v.feiraLivre = L.length ? L : [{ x: V.x + 6, z: V.z + 6, yaw: Math.PI * 1.25 }];
  }
  carregar(n, v) { const l = LUGAR.filter((r) => r !== v.r.id && r !== n.origem); n.origem = sort(l); n.trato = 1; n.regateou = false; n.nomeTodo = `${n.nome}, comitiva de ${NOMER[n.origem]}`; return NOMER[n.origem]; }
  plano(v, n, pl, noPier, embarca, vias) { // chamado pela lida
    const L = this.ponto(v), i = n.trilha ? 1 : 0, q = L[(i * 3 + (n.turnoC = (n.turnoC || 0) + 1)) % L.length], r = this.carregar(n, v), seg = this.G.lida.seguro(v), fim = vias.length ? { ...this.G.lida.fimDe(this.G.lida.mapa(v), sort(vias)), faz: ['aquece', 'ouve'], dura: rr(14, 24) } : null, para = { ...q, faz: ['conversa1', 'cintura', 'ouve', 'aponta', 'conversa2'], dura: rr(120, 190), diz: 'mercador' }; const p = pl('comitiva', n.trilha ? [noPier(4), ...(fim && seg ? [fim] : []), { ...para, dura: rr(50, 90) }, ...(vias.length > 1 && seg ? [{ ...this.G.lida.fimDe(this.G.lida.mapa(v), vias[1]), faz: ['ouve'], dura: 10 }] : []), embarca()] : [noPier(4), para, ...(fim && seg && R() < 0.5 ? [fim, { ...para, dura: 60 }] : []), embarca()]); p.r = r; return p;
  }
  async povoar(v) {
    if (this.feito.has(v)) return; this.feito.add(v); const { G } = this, r = v.r, [a, e, b] = QUEM[r.id], ids = (this.touch ? [[a, 0], [e, 1]] : [[a, 0], [e, 1], [b, 2]]).filter(([i]) => v.sis.corpoDe(i)); v.F = { ...v.F, OFICIO: { ...v.F.OFICIO, comitiva: FALA.oficio } };
    try { for (const [id, k] of ids) { if (k === 1) (v.guardas ||= new Set()).add(id); await v.lote(id, 2); const f = POR_ID.get(id), chave = `${r.id}:comitiva${k}`, nome = f.nome.split(' ')[0], n = v.novo(id, 0, 0, { chave, nome, nomeTodo: k === 1 ? `${nome}, escolta da comitiva` : nome, sx: f.sexo, mem: G.save.mem?.[chave] || [0, 0, 0], hp: 100, fase: 'livre', passo: 'caminhada', ritmo: 1.35, esc: 1, alvoV: new THREE.Vector3(), prazo: 0, sauda: -99, modo: 'vila', trab: 'passa', ...(k === 1 ? { passa: 'acompanha', par: a, escoltaC: true } : { passa: 'comitiva', oficio: 'comitiva', serv: 'comitiva', cavaloC: 1 + ((r.id.length + k) % 3), trilha: k === 2 }) }); n.v = 0; if (k !== 1) this.carregar(n, v); v.escolher(n, true); await new Promise((ok) => setTimeout(ok, 0)); }
      const feitos = new Set(); for (const [id] of ids) { const f = POR_ID.get(id), k = f.pecas.corpo + f.estilo; if (feitos.has(k)) continue; feitos.add(k); const n = v.npcs.find((x) => x.id === id), p = await v.sis.criar(id, { nivel: 2 }); v.vestiu(n, p); for (const c of ACOES_VILA) { await p.preparar(c); await new Promise((ok) => setTimeout(ok, 0)); } v.guardar(id, p); }
    } catch (x) { console.warn('Comitivas:', x); }
  }
  // ---------- cavalo de carga: segue quem o puxa ----------
  fardo() {
    if (this.fardoG) return this.fardoG.clone(); const o = new Obra(this.G.cen), saco = (rx, ry, rz, cor) => { const g = new THREE.SphereGeometry(1, 18, 14).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = 1 + 0.05 * Math.sin(z * 7 + y * 4) + 0.03 * Math.sin(y * 11 + x * 5), k = (v) => Math.sign(v) * Math.abs(v) ** 0.72; p.setXYZ(i, k(x) * rx * q, k(y) * ry * q - (1 - Math.abs(z)) * 0.03, k(z) * rz * q); } g.computeVertexNormals(); return pintar(g, cor); }, rolo = (r, c, cor) => pintar(new THREE.CylinderGeometry(r, r, c, 16, 1).toNonIndexed().rotateZ(Math.PI / 2), cor);
    for (const s of [-1, 1]) { o.por('pano', mover(saco(0.17, 0.25, 0.36, s > 0 ? '#c9ae84' : '#a98a62'), s * 0.42, -0.1, 0)); for (const z of [-0.17, 0.17]) { o.por('tabua', mover(viga(0.022, 0.5, 0.045, { cor: '#4a3322' }), s * 0.605, -0.1, z)); o.por('tabua', mover(viga(0.42, 0.022, 0.045, { cor: '#4a3322' }), s * 0.4, 0.165, z)); } } // alforjes com correias
    o.por('pano', mover(rolo(0.13, 0.78, '#7d3f33'), 0, 0.27, -0.27)); o.por('pano', mover(rolo(0.105, 0.7, '#54684f'), 0, 0.25, 0.27)); for (const x of [-0.24, 0.24]) o.por('tabua', mover(rolo(0.137, 0.035, '#4a3322'), x, 0.27, -0.27)); o.por('tabua', mover(viga(0.42, 0.26, 0.28, { cor: '#a3835a' }), 0, 0.29, 0.01)); o.por('tabua', mover(viga(0.46, 0.035, 0.32, { cor: '#7c5f3f' }), 0, 0.435, 0.01)); // mantas enroladas e baú
    const g = o.fim(); g.traverse((m) => { if (m.isMesh) m.castShadow = true; }); this.fardoG = g; return g.clone();
  }
  cavalo(n, dt, cam) {
    let c = this.cav.get(n); const { G } = this, ver = !n.oculto && !!G.montaria?.modelo && Math.hypot(n.x - cam.x, n.z - cam.z) < 135; if (!ver) { if (c) { c.sumir(); this.cav.delete(n); } return; }
    const tras = (d) => ({ x: n.x - Math.sin(n.yaw) * d - Math.cos(n.yaw) * 0.5, z: n.z - Math.cos(n.yaw) * d + Math.sin(n.yaw) * 0.5 });
    if (!c) { c = new Cavalo(G.montaria, n.cavaloC, true); const q = tras(2.2); c.pos.set(q.x, heightAt(q.x, q.z), q.z); c.yaw = n.yaw; c.o.rotation.set(0, 0, 0); const g = this.fardo(), p = c.assento(new THREE.Vector3()); G.scene.add(g); g.position.set(c.pos.x, p.y + 0.62, p.z + 0.02); g.updateMatrixWorld(true); c.lombo.attach(g); this.cav.set(n, c); }
    const dx = n.x - c.pos.x, dz = n.z - c.pos.z, d = Math.hypot(dx, dz); if (d > 16) { const q = tras(2.2); c.pos.set(q.x, heightAt(q.x, q.z), q.z); c.yaw = n.yaw; } let alvo = 0; const g0 = c.yaw; if (d > 2.25) { alvo = Math.min(5.2, Math.max(n.v || 0, 0.5) + (d - 2.25) * 1.3); c.yaw += Math.max(-dt * 2.6, Math.min(dt * 2.6, ang(Math.atan2(dx, dz) - c.yaw))); c.clip = 'parado'; c.ate = 0; } else if (G.time > (c.ate || 0)) { c.ate = G.time + rr(4, 9); c.clip = sort(['parado', 'come', 'parado', 'alerta']); }
    c.v += (alvo - c.v) * Math.min(1, dt * 4); if (c.v < 0.06) c.v = 0; c.giro = ang(c.yaw - g0) / Math.max(dt, 1e-3); if (c.v) { const e = { x: c.pos.x + Math.sin(c.yaw) * c.v * dt, z: c.pos.z + Math.cos(c.yaw) * c.v * dt }; if (dist(e, n) > 1.4) { collide(e, 0.45); c.pos.x = e.x; c.pos.z = e.z; } } const pl = G.pl, p = Math.hypot(pl.pos.x - c.pos.x, pl.pos.z - c.pos.z); if (p < 0.95 && p > 0.01 && pl.state !== 'monta') { pl.pos.x += (pl.pos.x - c.pos.x) / p * (0.95 - p); pl.pos.z += (pl.pos.z - c.pos.z) / p * (0.95 - p); }
    const h = heightAt(c.pos.x, c.pos.z); c.pos.y += (h - c.pos.y) * Math.min(1, dt * 12); c.quadro(dt, cam);
  }
  atualizar(dt, camera) {
    const { G } = this, v = G.vila; if ((this.t += dt) > 0.6) { this.t = 0; if (v?.r && v.npcs.length && this.M.completo && !this.feito.has(v) && (v.pronta || v.r.id === 'hrafnvik') && dist(G.pl.pos, v.centro) < 260) setTimeout(() => this.povoar(v), 1500); for (const [n, c] of this.cav) if (!v?.npcs.includes(n)) { c.sumir(); this.cav.delete(n); } }
    if (v?.npcs) for (const n of v.npcs) if (n.cavaloC) this.cavalo(n, dt, camera.position);
  }
}

