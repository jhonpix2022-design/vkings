// Ponte entre o jogo e o sistema de personagens. Sem arquivos GLB reais, o jogo segue exatamente como antes.
import * as THREE from 'three';
import { Ativos } from './ativos.js'; import { Acervo } from './animacao.js'; import { Fusao } from './fusao.js'; import { Materiais } from './materiais.js'; import { Sistema } from './personagem.js'; import { Hrafnvik } from '../mundo/gente.js'; import { canonico } from './ossos.js'; import { ELENCO } from './catalogo.js'; import { CLIPES_LUTA, CLIPES_INIMIGO } from '../mundo/golpes.js';

export async function montar(renderer, { ajustar } = {}) { const at = new Ativos(renderer); await at.manifesto(); const ac = new Acervo(at), mat = new Materiais(at, ajustar), sis = new Sistema(at, ac, mat, canonico); sis.fusao = new Fusao(sis, renderer); return { at, ac, mat, sis, iniciar: () => ac.iniciar() }; }

export async function prepararElenco(G, renderer, { ajustar, heightAt, slopeAt, collide, blocked, SITES }) {
  const e = await montar(renderer, { ajustar }), { sis, ac, mat } = e, m = G.models, papel = {}; G.elenco = e;
  for (const p of ['jogador', 'minion', 'warrior', 'jarl']) if (sis.situacao(ELENCO[p]) !== 'aguardando') papel[p] = ELENCO[p]; const vila = ELENCO.vila.filter((i) => sis.situacao(i) !== 'aguardando');
  e.papel = papel; e.vila = vila; const usar = Object.keys(papel).length || vila.length; if (!usar) { e.quadro = () => {}; return e; }
  sis.solo = heightAt; await e.iniciar(); await Promise.all(Object.values(papel).map((i) => sis.precarregar(i).catch(() => 0)));
  const clipes = (rig, lista) => lista.map((c) => ac.adaptar({ clip: c, rig: ac.base.rig }, rig)); // mesmos nomes e tempos: a mecânica não muda
  const ALT = { jogador: 1.9 / 0.88, minion: 2, warrior: 2.05, jarl: 2.05 };
  const vestir = (p, k) => { const f = ALT[k] / p.altura; p.raiz.children[0].scale.multiplyScalar(f); p.raiz.children[0].position.multiplyScalar(f); const w = new THREE.Group(); w.add(p.raiz); p.externo = true; w.userData.personagem = p; return w; };
  if (papel.jogador) { const p = sis.criarSync(papel.jogador); if (p) { const w = vestir(p, 'jogador'), arma = p.encaixe('mao_d'); arma.name = '1H_Axe'; if (!p.pecas.has('mao_d') && sis.registro('', papel.jogador)) { const v = m.viking.getObjectByName('1H_Axe'), s = m.viking.getObjectByName('Barbarian_Round_Shield'); w.updateMatrixWorld(true); for (const [o, q] of [[v, arma], [s, p.encaixe('mao_e')]]) if (o) { const c = o.clone(); c.position.set(0, 0, 0); c.quaternion.identity(); c.name = 'arma'; c.visible = true; q.add(c); } } const TROCA = { Idle: 'G_ParadoArma', Walking_A: 'G_AndaArma', Running_A: 'G_CorreArma', Running_B: 'G_Dispara' }; // postura e passada realistas, com os nomes que o jogo já usa
    m.vBase = [...m.vClips.map((c) => { const n = ac.base.clipes.get(TROCA[c.name]); if (!n) return c; const k = n.clone(); k.name = c.name; return k; }), ...Object.entries({ Idle: 'G_Parado', Walking_A: 'G_Anda', Running_A: 'G_Corre', Running_B: 'G_DisparaLivre' }).map(([n, g]) => { const c = ac.base.clipes.get(g)?.clone(); if (c) c.name = n + '_L'; return c; }).filter(Boolean), ...['G_Acena', 'G_Boia', 'G_Nada', 'G_NadaRapido', 'G_Faca', 'G_Empurra', 'G_LancaRede', 'G_PuxaRede', 'G_Fora', 'G_Calma', 'G_Conversa1', 'G_Conversa2', 'G_Leme', 'G_Rema', 'G_Cavalga', 'G_CavalgaTrote', 'G_CavalgaGalope', 'G_CavalgaGolpe', 'G_ArcoMira', 'G_ArcoAnda', 'G_ArcoPuxa', 'G_ArcoSolta', 'G_Brinda', 'PickUp', ...CLIPES_LUTA].map((n) => ac.base.clipes.get(n)).filter(Boolean)]; m.vClips = clipes(p.rig, m.vBase); m.viking = w; m.outro = () => { const q = sis.criarSync(papel.jogador); return { o: vestir(q, 'jogador'), clips: m.vClips }; }; /* corpo de outro jogador */ } }
  m.sClips = [...m.sClips, ...CLIPES_INIMIGO.map((n) => ac.base.clipes.get(n)).filter(Boolean)];
  m.fabrica = {}; for (const k of ['minion', 'warrior', 'jarl']) if (papel[k]) { const mod = sis.criarSync(papel[k]); if (!mod) continue; const cl = clipes(mod.rig, m.sClips); mod.descartar(); m.fabrica[k] = () => { const p = sis.criarSync(papel[k]); return { o: vestir(p, k), clips: cl }; }; }
  if (vila.length) { e.pop = G.vila = new Hrafnvik(sis, G, { altura: heightAt, colidir: (n, r) => collide(n, r), livre: (x, z) => heightAt(x, z) > 1.2 && slopeAt(x, z) < 0.6 && !blocked(x, heightAt(x, z) + 1, z), detalhados: 14 }); await e.pop.nascer(vila).catch((x) => console.warn('Moradores:', x)); }
  await mat.prontas(); // a tela de carregamento espera as texturas do elenco
  let env = null, ultimo = -9; const pm = new THREE.PMREMGenerator(renderer);
  e.quadro = (dt, camera, hora, ceu) => { // reflexos dos metais acompanham o céu
    if (Math.abs(hora - ultimo) > 0.3 && ceu) { ultimo = hora; const pai = ceu.parent, c = new THREE.Scene(), pos = ceu.position.clone(); ceu.position.set(0, 0, 0); c.add(ceu); const n = pm.fromScene(c, 0.02, 1, 2000); ceu.position.copy(pos); pai.add(ceu); mat.ambiente(n.texture); env?.dispose(); env = n; }
    sis.atualizar(dt, camera); e.pop?.atualizar(dt, camera);
  };
  return e;
}
