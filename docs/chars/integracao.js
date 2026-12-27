// Ponte entre o jogo e o sistema de personagens. Sem arquivos GLB reais, o jogo segue exatamente como antes.
import * as THREE from 'three';
import { Ativos } from './ativos.js'; import { Acervo } from './animacao.js'; import { Fusao } from './fusao.js'; import { Materiais } from './materiais.js'; import { Sistema } from './personagem.js'; import { Hrafnvik } from '../mundo/gente.js'; import { canonico } from './ossos.js'; import { ELENCO } from './catalogo.js'; import { CLIPES_LUTA, CLIPES_INIMIGO } from '../mundo/golpes.js';

// o que os reflexos veem abaixo do céu: chão escuro e a linha da mata no horizonte, na luz da hora
let pais; const cor = new THREE.Color();
function paisagem(ceu) {
  if (!pais) { const P = [], I = [], N = 96, h = (a) => 0.05 + 0.055 * Math.abs(Math.sin(a * 5) * Math.sin(a * 13 + 1)) + 0.03 * Math.abs(Math.sin(a * 37)); for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, x = Math.cos(a), z = Math.sin(a); P.push(x, h(a), z, x, -0.02, z, x * 0.4, -0.5, z * 0.4); } P.push(0, -0.6, 0); for (let i = 0; i < N; i++) { const a = i * 3, b = a + 3; I.push(a, a + 1, b, b, a + 1, b + 1, a + 1, a + 2, b + 1, b + 1, a + 2, b + 2, a + 2, (N + 1) * 3, b + 2); } const g = new THREE.BufferGeometry(), C = []; for (let i = 0; i <= N; i++) C.push(0.5, 0.55, 0.48, 1, 0.98, 0.86, 0.8, 0.76, 0.66); C.push(0.7, 0.66, 0.58); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); pais = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, toneMapped: false })); pais.scale.setScalar(300); pais.frustumCulled = false; pais.renderOrder = 5; }
  const u = ceu.material.uniforms; cor.copy(u.uHor.value).multiplyScalar(0.32).add(u.uZen.value.clone().multiplyScalar(0.2)); cor.r += u.uSunCol.value.r * 0.05; cor.g += u.uSunCol.value.g * 0.05; cor.b += u.uSunCol.value.b * 0.04; pais.material.color.copy(cor); return pais;
}

export async function montar(renderer, { ajustar } = {}) { const at = new Ativos(renderer); await at.manifesto(); const ac = new Acervo(at), mat = new Materiais(at, ajustar), sis = new Sistema(at, ac, mat, canonico); sis.fusao = new Fusao(sis, renderer); return { at, ac, mat, sis, iniciar: () => ac.iniciar() }; }

export async function prepararElenco(G, renderer, { ajustar, heightAt, slopeAt, collide, blocked, SITES }) {
  const e = await montar(renderer, { ajustar }), { sis, ac, mat } = e, m = G.models, papel = {}; G.elenco = e;
  for (const p of ['jogador', 'minion', 'warrior', 'jarl']) if (sis.situacao(ELENCO[p]) !== 'aguardando') papel[p] = ELENCO[p]; const vila = ELENCO.vila.filter((i) => sis.situacao(i) !== 'aguardando');
  e.papel = papel; e.vila = vila; const usar = Object.keys(papel).length || vila.length; if (!usar) { e.quadro = () => {}; return e; }
  sis.solo = heightAt; await e.iniciar(); await Promise.all(Object.entries(papel).map(([k, i]) => sis.precarregar(i, k === 'jogador' ? 0 : 1).catch(() => 0)));
  const clipes = (rig, lista) => lista.map((c) => ac.adaptar({ clip: c, rig: ac.base.rig }, rig)); // mesmos nomes e tempos: a mecânica não muda
  const ALT = { jogador: 1.9 / 0.88, minion: 2, warrior: 2.05, jarl: 2.05 };
  const vestir = (p, k) => { const f = ALT[k] / p.altura; p.raiz.children[0].scale.multiplyScalar(f); p.raiz.children[0].position.multiplyScalar(f); const w = new THREE.Group(); w.add(p.raiz); p.externo = true; w.userData.personagem = p; return w; };
  if (papel.jogador) { const p = sis.criarSync(papel.jogador); if (p) { const w = vestir(p, 'jogador'), arma = p.encaixe('mao_d'); arma.name = '1H_Axe'; if (!p.pecas.has('mao_d') && sis.registro('', papel.jogador)) { const v = m.viking.getObjectByName('1H_Axe'), s = m.viking.getObjectByName('Barbarian_Round_Shield'); w.updateMatrixWorld(true); for (const [o, q] of [[v, arma], [s, p.encaixe('mao_e')]]) if (o) { const c = o.clone(); c.position.set(0, 0, 0); c.quaternion.identity(); c.name = 'arma'; c.visible = true; q.add(c); } } const TROCA = { Idle: 'G_ParadoArma', Walking_A: 'G_AndaArma', Running_A: 'G_CorreArma', Running_B: 'G_Dispara' }; // postura e passada realistas, com os nomes que o jogo já usa
    m.vBase = [...m.vClips.map((c) => { const n = ac.base.clipes.get(TROCA[c.name]); if (!n) return c; const k = n.clone(); k.name = c.name; return k; }), ...Object.entries({ Idle: 'G_Parado', Walking_A: 'G_Anda', Running_A: 'G_Corre', Running_B: 'G_DisparaLivre' }).map(([n, g]) => { const c = ac.base.clipes.get(g)?.clone(); if (c) c.name = n + '_L'; return c; }).filter(Boolean), ...['G_Acena', 'G_Boia', 'G_Nada', 'G_NadaRapido', 'G_Faca', 'G_Empurra', 'G_LancaRede', 'G_PuxaRede', 'G_Fora', 'G_Calma', 'G_Conversa1', 'G_Conversa2', 'G_Leme', 'G_Rema', 'G_Cavalga', 'G_CavalgaTrote', 'G_CavalgaGalope', 'G_CavalgaGolpe', 'G_ArcoMira', 'G_ArcoAnda', 'G_ArcoPuxa', 'G_ArcoSolta', 'G_Brinda', 'PickUp', ...CLIPES_LUTA].map((n) => ac.base.clipes.get(n)).filter(Boolean)]; m.vClips = clipes(p.rig, m.vBase); m.viking = w; m.outro = () => { const q = sis.criarSync(papel.jogador); return { o: vestir(q, 'jogador'), clips: m.vClips }; }; /* corpo de outro jogador */ } }
  m.sClips = [...m.sClips, ...CLIPES_INIMIGO.map((n) => ac.base.clipes.get(n)).filter(Boolean)];
  m.fabrica = {}; for (const k of ['minion', 'warrior', 'jarl']) if (papel[k]) { const mod = sis.criarSync(papel[k]); if (!mod) continue; const cl = clipes(mod.rig, m.sClips); mod.descartar(); m.fabrica[k] = () => { const p = sis.criarSync(papel[k]); return { o: vestir(p, k), clips: cl }; }; }
  if (vila.length) { e.pop = G.vila = new Hrafnvik(sis, G, { altura: heightAt, colidir: (n, r) => collide(n, r), livre: (x, z) => heightAt(x, z) > 1.2 && slopeAt(x, z) < 0.6 && !blocked(x, heightAt(x, z) + 1, z), detalhados: 14 }); await e.pop.nascer(vila).catch((x) => console.warn('Moradores:', x)); }
  await mat.prontas(); // a tela de carregamento espera as texturas do elenco
  let env = null, envC = null, falta = 0, ultimo = -9; const pm = new THREE.PMREMGenerator(renderer);
  const captar = (ceu, terra) => { const pai = ceu.parent, c = new THREE.Scene(), pos = ceu.position.clone(); ceu.position.set(0, 0, 0); c.add(ceu); if (terra) c.add(paisagem(ceu)); const n = pm.fromScene(c, 0.02, 1, 2000); ceu.position.copy(pos); pai.add(ceu); return n; };
  e.refazerCeu = () => { ultimo = -9; envC?.dispose(); envC = null; };
  e.quadro = (dt, camera, hora, ceu) => { // reflexos dos metais acompanham o céu
    if (Math.abs(hora - ultimo) > 0.3 && ceu) { ultimo = hora; const n = captar(ceu); mat.ambiente(n.texture); env?.dispose(); env = n; falta = !envC ? 0 : 2; if (!envC) { envC = captar(ceu, true); G.scene.environment = envC.texture; } }
    else if (falta && ceu && --falta === 0) { const n = captar(ceu, true); G.scene.environment = n.texture; envC.dispose(); envC = n; } // o cenário inteiro reflete o céu, o chão e a linha da mata; um quadro depois, para não pesar
    sis.atualizar(dt, camera); e.pop?.atualizar(dt, camera);
  };
  return e;
}
