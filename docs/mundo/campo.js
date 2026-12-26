// A vida fora dos muros: as cabanas da floresta, quem mora nelas e quem cuida do haras de cada reino.
import * as THREE from 'three';
import { soloAt, heightAt, addCircle, boxes, sombra } from '../world.js';
import { clareiras } from './clareiras.js'; import { cabana, quintal } from '../cenario/cabana.js'; import { haras } from '../cenario/haras.js'; import { placa } from '../cenario/cidade.js';
import * as obras from '../cenario/obras.js'; import * as of from '../cenario/oficios.js';
import { POR_ID } from '../chars/catalogo.js'; import * as T from '../vila/falas-casas.js';
const R = Math.random, rr = (a, b) => a + R() * (b - a), sort = (l) => l[(R() * l.length) | 0], dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rumo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), $dir = (y, x, z) => [x * Math.cos(y) + z * Math.sin(y), z * Math.cos(y) - x * Math.sin(y)];
const TEMAS = [
  { of: 'mata0', serv: 'fio', oq: 'lenha e fio de machado', apos: 'da lenha', falas: ['Corto uma, planto duas. A mata cobra juros.', 'Seu machado está triste. Deixe eu ver esse fio.', 'De noite escuto passos entre as árvores. Bato na parede e eles param.'] },
  { of: 'mata1', serv: 'cura', oq: 'ervas e curativos', apos: 'das ervas', quintal: 'horta', falas: ['Milefólio para o corte, casca de salgueiro para a dor.', 'Vim para a floresta atrás de silêncio. Achei, e ele conversa.', 'Os da cidade só lembram de mim quando sangram.'] },
  { of: 'mata2', serv: 'pele', oq: 'couros e peles', apos: 'das peles', varal: true, falas: ['Pele boa se tira quente e se estica sem pressa.', 'Sigo o rastro do cervo, o lobo segue o meu.', 'Moro longe porque curtir couro não faz amigos. Sinta o cheiro.'] },
  { of: 'mata3', serv: 'pao', oq: 'mel e provisões', apos: 'do mel', quintal: 'colmeia', falas: ['As abelhas sabem quem vem com raiva. Respire antes de entrar.', 'Urso gosta de mel e eu também. Nos revezamos.', 'Leve provisões. A floresta é maior por dentro do que por fora.'] },
  { of: 'mata4', serv: 'bebida', oq: 'hidromel e uma cadeira', apos: 'do fogo', falas: ['Fui remador por vinte verões. Agora só remo a colher do ensopado.', 'Sente. Quem chega a pé merece ouvir primeiro e falar depois.', 'Já vi luzes azuis dançando naquele vale. Não bebi naquele dia. Quase nada.'] },
];
const CAVALARICO = ['Cavalo sente medo antes de você. Suba com calma.', 'Assobie e ele vem. Só não vem por cima do mar.', 'No galope ele cansa. Deixe trotar um pouco e ele volta.', 'Corvo é o mais ligeiro. Aurora é a mais bonita, e sabe disso.'];
const FALAS_G = { rumo: ['Siga a fumaça e você acha a vila.', 'Há outras cabanas na mata. Procure a luz entre as árvores.', 'Volte antes de escurecer, ou fique para o ensopado.'] };

// ---------- construção, na tela de carregamento ----------
export function erguerCampo(Rn, I, grupo, cen, W) {
  Rn.cabanas = []; const solto = [];
  for (const q of clareiras(I)) {
    const g = new THREE.Group(), y0 = soloAt(q.x, q.z), s = Math.sin(q.yaw), c = Math.cos(q.yaw), mundo = (x, z) => ({ x: q.x + x * c + z * s, z: q.z - x * s + z * c }), alt = (x, z) => { const p = mundo(x, z); return soloAt(p.x, p.z) - y0; }; g.position.set(q.x, y0, q.z); g.rotation.y = q.yaw; grupo.add(g); solto.push([g, q]);
    const por = (o, x, z, ry = 0) => { o.position.set(x, alt(x, z), z); o.rotation.y = ry; g.add(o); return mundo(x, z); }, fisica = (m) => { for (const [x, z, w, d, baixo] of m.caixas) { const p = mundo(x, z); boxes.push({ ...p, a: q.yaw, w, d, ...(baixo ? { baixo } : {}) }); } for (const [x, z] of m.pilares) { const p = mundo(x, z); addCircle(p.x, p.z, 0.24); } };
    if (q.haras) {
      const m = haras(cen, alt); g.add(m.g); fisica(m); const v = mundo(...m.vend); por(placa(cen, 'HARAS'), m.placa[0], m.placa[1] + 1.4, 0); { const p = mundo(m.placa[0], m.placa[1] + 1.4); addCircle(p.x, p.z, 0.16); } sombra(mundo(0, -5.2).x, mundo(0, -5.2).z, 0, 0.5, { a: q.yaw, w: 4.6, d: 2.2 }); W.fires.push({ ...mundo(m.luz[0], m.luz[2]), y: y0 + m.luz[1], torch: true, lit: true });
      const ban = mundo(7.4, 1.2); por(of.banco(cen), 7.4, 1.2, -Math.PI / 2); addCircle(ban.x, ban.z, 0.35); Rn.haras = { x: q.x, z: q.z, yaw: q.yaw, haras: true, gente: [], postos: [{ tipo: 'campo', ...v, yaw: q.yaw + 0.5, acoes: ['cintura', 'parado', 'ouve'], dono: null, vende: true }, { tipo: 'campo', ...mundo(-4.6, -1.9), yaw: q.yaw, acoes: ['varre'], prop: 'vassoura', dono: null }] }; continue;
    }
    const m = cabana(cen, alt, q.n), tema = TEMAS[(q.n + I.id.length) % 5]; g.add(m.g); fisica(m); sombra(q.x, q.z, 0, 0.7, { a: q.yaw, w: m.w, d: m.d }); { const p = mundo(m.fumo.x, m.fumo.z); W.fumos.push({ ...p, y: y0 + m.fumo.y, q: 0.1, v: 0.9, s: 0.45, a: 0.26 }); }
    const zf = m.d + 4.1, xf = m.lado * 1.7, F = por(obras.fogueira(cen, false), xf, zf); addCircle(F.x, F.z, 1.05); W.fires.push({ ...F, y: soloAt(F.x, F.z), big: false, lit: true }); sombra(F.x, F.z, 5.2, 0.5); sombra(mundo(0, m.d + 1.6).x, mundo(0, m.d + 1.6).z, 3.4, 0.5); const Q = { ...F, l: [], prox: 0, i: 0, mata: 1 }, P = [], posto = (x, z, olha, acoes, o = {}) => { const p = mundo(x, z); P.push({ tipo: 'campo', ...p, yaw: typeof olha === 'number' ? q.yaw + olha : rumo(p, mundo(...olha)), acoes, dono: null, ...o }); };
    for (const a of [0.5, 2.5]) { const x = xf + Math.cos(a) * 2, z = zf + Math.sin(a) * 1.9, ry = Math.atan2(xf - x, zf - z); por(of.banco(cen), x, z, ry); for (const e of [-0.45, 0, 0.45]) { const p = mundo(x + Math.cos(ry) * e, z - Math.sin(ry) * e); addCircle(p.x, p.z, 0.22); } posto(x, z, [xf, zf], ['sentado', 'sentado_fala', 'sentado_bebe'], { senta: true, roda: Q, noite: true, prop: 'caneca' }); }
    posto(xf - m.lado * 1.95, zf - 0.4, [xf, zf], ['aquece', 'parado'], { roda: Q, noite: true }); const kx = -m.lado * 2.6, kz = m.d + 2.8, K = por(of.cepo(cen), kx, kz, 0.4); addCircle(K.x, K.z, 0.34); posto(kx + 0.75, kz + 0.65, [kx, kz], ['racha'], { arma: 'machado_02', som: 'lenha' }); posto(m.porta.x - m.lado * 0.2, m.porta.z + 0.5, 0, ['cintura', 'ouve', 'parado']); posto(m.porta.x + 0.5, m.porta.z + 0.2, 2.2, ['varre'], { prop: 'vassoura' });
    const ex = -m.lado * 4.6, ez = 1.2; if (tema.quintal) { const qg = quintal(cen, tema.quintal, (x, z) => alt(ex + x, ez + z)); qg.position.set(ex, 0, ez); g.add(qg); const p = mundo(ex, ez); boxes.push({ ...p, a: q.yaw, w: 1.1, d: tema.quintal === 'horta' ? 0.9 : 0.4, baixo: tema.quintal === 'horta' ? 0.4 : 1.1 }); posto(ex, ez + 1.4, [ex, ez], ['colhe', 'interacao', 'parado'], { prop: 'cesto' }); } else if (tema.varal) { const p = por(of.varal(cen), ex, ez, 0); boxes.push({ ...p, a: q.yaw, w: 1.4, d: 0.35 }); posto(ex, ez + 0.9, [ex, ez], ['interacao', 'cintura']); }
    const dr = mundo(m.porta.x, m.porta.z); Rn.cabanas.push({ x: dr.x, z: dr.z, yaw: q.yaw + Math.PI, cabana: { x: q.x, z: q.z, n: q.n, tema, gente: [], postos: P, porta: dr } });
  }
  for (const [g] of solto) g.regiao = true; return { quadro(p) { for (const [g, q] of solto) g.visible = Math.hypot(p.x - q.x, p.z - q.z) < 185; } };
}

// ---------- quem mora ----------
const CANDIDATOS = ['npcs-19', 'npcs-06', 'npcs-30', 'npcs-21', 'npcs-14', 'npcs-24', 'npcs-10', 'npcs-15', 'npcs-04', 'npcs-11', 'npcs-28', 'npcs-03', 'npcs-16', 'npcs-23', 'npcs-20', 'npcs-27', 'npcs-02', 'npcs-13', 'npcs-26', 'npcs-17', 'npcs-12', 'npcs-29', 'npcs-22', 'npcs-05', 'npcs-18', 'npcs-25', 'npcs-01', 'npcs-09'];
export class Campo {
  constructor(G, M) { Object.assign(this, { G, M, t: 0 }); G.campo = this; }
  get noite() { return (this.G.hora || 0) > 2.3; }
  async mudar(v, C, r) { // o corpo dos moradores só é carregado quando alguém chega perto
    if (this.ocupado || C.pronto) return; this.ocupado = true; const { G } = this; try {
      const k = C.haras ? 6 : C.n, quantos = C.haras ? 1 : 2, usados = new Set(v.npcs.map((n) => n.id)), l = CANDIDATOS.filter((i) => v.sis.corpoDe(i) && !usados.has(i)), ids = []; for (let j = 0; j < quantos; j++) { const L = l.length ? l : CANDIDATOS.filter((i) => v.sis.corpoDe(i)), i = L[(k * 5 + j * 3 + r.id.length) % L.length]; ids.push(i); const p = l.indexOf(i); if (p >= 0) l.splice(p, 1); }
      for (let j = 0; j < ids.length; j++) { const id = ids[j]; await v.lote(id, 2); const f = POR_ID.get(id), sx = f.sexo === 'f' ? 'f' : 'm', N = T.NOMES[sx], nome = N[(k * 7 + j * 4 + r.id.length * 3) % N.length], chave = `${r.id}:campo${k}-${j}`, q = C.tema;
        const n = v.novo(id, 0, 0, { chave, nome, nomeTodo: C.haras ? `${nome}, ${sx === 'f' ? 'cavalariça' : 'cavalariço'}` : j ? `${nome}, da floresta` : `${nome} ${q.apos}, da floresta`, sx, mem: G.save.mem?.[chave] || [0, 0, 0], hp: 100, fase: 'livre', passo: 'caminhada', ritmo: 1.1 + j * 0.15, esc: 1, alvoV: new THREE.Vector3(), prazo: 0, sauda: -99, modo: 'vila', oficio: C.haras ? 'haras' : q.of, serv: C.haras ? 'cavalo' : j ? undefined : q.serv, campo: C, kc: j }); n.v = 0; C.gente.push(n); this.escolher(v, n, true); await new Promise((ok) => setTimeout(ok, 0)); }
      C.pronto = true; for (const h of r.portasCasa || []) if (h.c.cabana === C) h.dono = null; this.falas(v);
    } catch (e) { console.warn('Moradores da mata:', e); C.pronto = true; } finally { this.ocupado = false; } }
  falas(v) { if (v.F.OFICIO.mata0) return; const O = { ...v.F.OFICIO, haras: CAVALARICO }; for (const q of TEMAS) O[q.of] = q.falas; v.F = { ...v.F, OFICIO: O }; }
  escolher(v, n, ja) {
    if (n.campo.meu) return this.G.povoado.escolher(v, n, ja);
    v.soltar(n); const C = n.campo, tarde = this.noite && !C.haras && (n.kc || (this.G.hora || 0) > 2.75); if (tarde) { const p = C.porta; n.posto = { tipo: 'campo', x: p.x, z: p.z, yaw: rumo(p, C), acoes: ['parado'], dono: n, dorme: true }; n.dura = 2; n.fase = 'indo'; if (ja) { n.x = p.x; n.z = p.z; n.y = v.altura(n.x, n.z); n.recolhido = true; } else v.irPara(n, p.x, p.z); return; }
    const l = C.postos.filter((p) => !p.dono && p !== n.antes && (C.haras ? !!p.vende || R() < 0.15 : !this.noite || p.noite)), p = C.haras ? l.find((q) => q.vende) || C.postos[0] : sort(l); if (!p || p.dono) { n.fase = 'livre'; n.ate = v.t + 4; return; } n.antes = C.haras ? null : p; n.posto = p; p.dono = n; n.fase = 'indo'; n.dura = rr(18, 42) * (this.noite ? 2 : 1); if (ja) { n.x = p.x; n.z = p.z; n.y = v.altura(n.x, n.z); v.chegar(n); n.ate = v.t + R() * n.dura; } else v.irPara(n, p.x, p.z);
  }
  noMapa(ponto) { const V = (this.M.bolsa.vistas ||= {}); for (const r of this.G.reinos) for (const c of r.cabanas || []) if (V[r.id + c.cabana.n]) ponto(c.cabana.x, c.cabana.z, '#8a5a34', c.cabana.gente[0] ? `Cabana de ${c.cabana.gente[0].nome}` : 'Cabana', 3); }
  atualizar(dt, camera) {
    if ((this.t += dt) < 0.4) return; this.t = 0; const { G } = this, v = G.vila, r = v?.r, p = G.pl.pos; if (!r?.cabanas) return; const L = r.haras ? [...r.cabanas.map((c) => c.cabana), r.haras] : r.cabanas.map((c) => c.cabana);
    for (const C of L) { const d = dist(C, p); if (d < 150 && !C.pronto && (v.pronta || r.id === 'hrafnvik') && v.npcs.length) this.mudar(v, C, r); for (const n of C.gente) { if (n.recolhido && !(this.noite && !C.haras)) n.recolhido = false; else if (!n.recolhido && n.posto?.dorme && n.fase === 'posto') { n.recolhido = true; } else if (d > 60 && !n.recolhido && dist(n, C) > 45 && dist(n, p) > 60 && !['caido', 'fora'].includes(n.fase)) this.escolher(v, n, true); }
      if (!C.haras && d < 24 && G.mode === 'play' && C.gente.length) { const V = (this.M.bolsa.vistas ||= {}), k = r.id + C.n; if (!V[k]) { V[k] = 1; const n = C.gente[0]; G.hud.toast(`Cabana de ${n.nome}`, `Aqui tem ${C.tema.oq}`, 4); this.M.keep(); } } }
  }
}
