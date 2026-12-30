// Bandidos com cabeça: cercam, assobiam por ajuda, correm quando perdem e se rendem. E os cartazes de procurado de cada reino.
import * as THREE from 'three';
import { Draugr, walk } from '../actors.js'; import { heightAt, blocked, soloAt, lerp } from '../world.js';
import { fora, TIPO, FALAS, FORAS } from './foras.js'; import { etiqueta } from './mortos-rede.js'; import { POR_ID } from '../chars/catalogo.js';
const R = Math.random, sort = (l) => l[(R() * l.length) | 0], rr = (a, b) => a + R() * (b - a), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rumo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), gira = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
const LUTA = ['chase', 'attack', 'stun', 'mira', 'rise'], MEU = /^(p\d|r\d|noite|cartaz)/, LUGAR = ['hrafnvik', 'skogar', 'vetrheim', 'galdrheim', 'eldmark'], NOMER = { hrafnvik: 'Hrafnvik', skogar: 'Skógarheim', vetrheim: 'Vetrheim', galdrheim: 'Galdrheim', eldmark: 'Eldmark' }, DIA = 700;
// chance de correr e de se render quando a luta está perdida
const MEDO = { ladrao: [0.45, 0.45], vandalo: [0.25, 0.5], matador: [0.2, 0.3] }, PRESO = { ladrao: 28, vandalo: 34, matador: 60 }, BOLSO = { ladrao: [12, 30], vandalo: [10, 24], matador: [25, 55] };
const CAI = { ladrao: [0.1, ['punhal', 'seax', 'esfolar', 'curta', 'tiras']], vandalo: [0.09, ['francisca', 'barbado', 'aberto', 'marreta', 'pele']], matador: [0.2, ['franca', 'pantano', 'nasal', 'couro', 'saxl', 'corvo', 'bico']] };
// Os procurados: rosto do catálogo, crime, prêmio e a arma que só eles têm. foto: posição na folha mundo/procurados.webp
export const PROCURADOS = [
  { id: 'viloes-16', nome: 'Glam Olho-Morto', crime: 'Queimou três fazendas com gente dentro.', paga: 190, arma: 'caolha', grito: 'Mais um que leu o cartaz. Os outros estão debaixo desta terra.' },
  { id: 'viloes-19', nome: 'Gudrid Tecelã de Ossos', crime: 'Dá pouso a viajantes. Nenhum viu a manhã.', paga: 220, arma: 'tecela', grito: 'Entre, entre. Sempre cabe mais um no meu tear.' },
  { id: 'viloes-20', nome: 'Bersi Incendiário', crime: 'Pôs fogo no celeiro do inverno.', paga: 180, arma: 'brasa', grito: 'Sente o cheiro? É a sua sorte queimando!' },
  { id: 'viloes-15', nome: 'Ospak Escravista', crime: 'Vende gente nos portos do sul.', paga: 240, arma: 'grilhao', grito: 'Esse aí dá um bom preço. Peguem sem quebrar!' },
  { id: 'viloes-08', nome: 'Bodvar Perjuro', crime: 'Jurou paz a três reis e matou dois.', paga: 210, arma: 'perjura', grito: 'Juro que não vai doer. Eu sempre juro.' },
  { id: 'viloes-23', nome: 'Kalf Falso', crime: 'Fingiu ser sacerdote e levou o ouro do templo.', paga: 170, arma: 'reliquia', grito: 'Os deuses me perdoam. Já você, eles nem conhecem.' },
];
const FALA = {
  foge: ['Eu não ganho para isso!', 'Corre! Corre!', 'Fica com a estrada!'], rende: ['Chega! Eu me rendo!', 'Baixei a arma. Olha! Baixei!', 'Não me mate. Eu falo, eu pago!'],
  chama: ['Aqui! Venham todos!', 'Estão nos matando! Venham!', 'Ei, vocês da mata! Agora!'], livre: ['Você nunca mais me vê!', 'Que os deuses te paguem!'], preso: ['Conheço o caminho da corrente.', 'Anda devagar, a corda aperta.'],
  aceita: ['Do seu lado? Melhor que debaixo da terra. Aceito.', 'Você bate como quem manda. Eu sigo.'], nega: ['Seguir você? Prefiro a corrente.', 'Já tive chefe demais nesta vida.'], guarda: ['Mais um para a corrente. Bom trabalho.', 'Esse rosto eu conheço. Tome, você mereceu.'],
};

export class Bandidos {
  constructor(G, M) { Object.assign(this, { G, M, presos: [], cena: null, t: 0, refT: 0, foto: null, telas: new Map() }); G.bandidos = this; const i = new Image(); i.onload = () => { this.foto = i; this.telas.clear(); }; i.src = new URL('./procurados.webp', import.meta.url).href; }
  get b() { return this.M.bolsa.cartaz ||= { feitos: {}, alvo: null, receber: null }; }
  zerar() { for (const e of this.presos) this.tirar(e); this.presos = []; this.cena = null; }
  tirar(e) { if (!e.gone) e.sumir(); }
  fala(e, l, d = 2.6) { this.G.hud.legenda(e.nomeP || TIPO[e.tipo]?.nome || 'Bandido', sort(l), d); this.G.audio.voz?.(e.o.userData.personagem?.ficha.sexo === 'f' ? 'f' : 'm', d - 0.4, 0.8, 3); }
  cabe(e) { return !!(e.K.mata && !e.K.chefe && !e.reflexo && e.gid && e.gid[0] !== 'b' && MEU.test(e.camp)); }
  pares(e) { return this.G.enemies.filter((q) => q !== e && q.alive && !q.reflexo && q.camp === e.camp && LUTA.includes(q.state) && dist(q.pos, e.pos) < 40); }

  // ---------- cercar: quem está muito junto de outro se afasta em volta do alvo ----------
  espalha(e, pl) {
    let n = 1; const a = rumo(pl.pos, e.pos), L = []; for (const q of this.G.enemies) if (q !== e && q.alive && (q.alvo || this.G.pl) === pl && LUTA.includes(q.state) && dist(q.pos, pl.pos) < 13) { n++; L.push(q); } if (n < 2) return 0; const lim = Math.min(2.1, 6.283 / n); let s = 0;
    for (const q of L) { const b = rumo(pl.pos, q.pos), d = Math.atan2(Math.sin(a - b), Math.cos(a - b)); if (Math.abs(d) < lim) s += (d === 0 ? e.side : Math.sign(d)) * (1 - Math.abs(d) / lim); } return Math.max(-1, Math.min(1, s * 1.6));
  }
  // ---------- coragem ----------
  abalou(e) { // apanhou e continua de pé: vale a pena seguir lutando?
    if (e.decidiu || !this.cabe(e) || !LUTA.includes(e.state)) return false; const P = this.pares(e), k = e.hp / e.max, so = !P.length && e.viuCair; if (!(k < 0.3 && P.length < 3 || so && k < 0.55)) return false;
    e.decidiu = true; const [f, r] = MEDO[e.tipo] || MEDO.ladrao, x = R(), fr = e.procurado ? 0 : f, rr0 = e.procurado ? 0.45 : r; if (x < rr0) { this.render(e); return true; } if (x < rr0 + fr) { this.corre(e); return true; } return false;
  }
  corre(e) { e.state = 'foge'; e.t = 0; e.defende = false; this.fala(e, FALA.foge, 2); }
  caiu(e) { // alguém morreu: os outros viram
    if (this.cena?.alvo === e) this.pegou(e, false); if (!this.cabe(e)) return; if (!e.procurado && R() < CAI[e.tipo]?.[0]) this.G.arsenal.achou(sort(CAI[e.tipo][1]));
    const P = this.pares(e); for (const q of P) q.viuCair = true; const { G } = this; if (!P.length || P.length > 2 || G.time < this.refT || !/^(p|r|noite)/.test(e.camp) || R() > 0.55) return;
    this.refT = G.time + 110; const q = P[0], camp = e.camp, saga = G.save; this.fala(q, FALA.chama); G.audio.tone?.(1500, 2300, 0.3, 0.35, 'sine'); G.audio.tone?.(2300, 1600, 0.35, 0.3, 'sine', 0.34); G.hud.nota('Um deles chamou reforço', false);
    setTimeout(() => { if (G.save !== saga || G.pl.dead || G.alem || this.M.noMar() || G.mode !== 'play' || !G.enemies.some((x) => x.camp === camp && x.alive && LUTA.includes(x.state))) return; for (let i = 0; i < (G.touch ? 1 : 2); i++) { const n = this.novo(null, i ? 'minion' : R() < 0.35 ? 'warrior' : 'minion', q.pos.x, q.pos.z, camp, true); n.home = { ...q.home }; if (camp === 'noite') G.noite?.L.push(n); n.rise(); } }, 5500);
  }
  novo(id, kind, x, z, camp, buried) { const { G, M } = this, g = id ? etiqueta() : 'n' + etiqueta().slice(1), m = id && M.fab ? { ...G.models, fabrica: { ...G.models.fabrica, [kind]: M.fab(id) } } : fora(G, kind, g), e = new Draugr(m, G, kind, x, z, camp, buried); e.gid = g; G.enemies.push(e); return e; }

  // ---------- rendição: sai da luta e espera a sua decisão ----------
  render(e) {
    const { G } = this, camp = e.camp; e.state = 'rende'; e.t = 0; e.defende = false; e.rendido = true; e.kv.set(0, 0, 0); const p = e.o.userData.personagem; if (p) { p.oculta = new Set(['mao_d', 'mao_e']); p.mostrar(); } if (e.saque) { this.M.bolsa.ouro += e.saque; G.hud.nota(`Você recuperou ${e.saque} de ouro`, true); e.saque = 0; }
    G.enemies = G.enemies.filter((q) => q !== e); this.presos.push(e); this.fala(e, FALA.rende, 3); G.hud.nota(`${e.nomeP || TIPO[e.tipo].nome} se rendeu. Chegue perto e decida`, true); if (/^p\d/.test(camp) && !G.enemies.some((q) => q.camp === camp && q.alive)) G.hud.toast('Clareira limpa', 'Acenda a fogueira rúnica');
  }
  soltar(e) { this.presos = this.presos.filter((q) => q !== e); }
  mover(e, dt) {
    const { G } = this, pl = G.pl, pos = e.pos; e.t += dt; e.dist = dist(pos, pl.pos); if (e.flash > 0) { e.flash = Math.max(0, e.flash - dt * 7); e.mats.forEach((m) => m.emissive.setRGB(e.flash * 0.13, e.flash * 0.06, e.flash * 0.03)); } let q = null, perto = 0, v = 0;
    if (e.state === 'preso') { q = e.leva || pl.pos; perto = e.leva ? 1 : 2.3; } else if (e.state === 'livre') q = { x: pos.x + Math.sin(e.fuga) * 9, z: pos.z + Math.cos(e.fuga) * 9 }; else if (e.t > 45 && e.dist > 6) { this.soltar(e); this.livrar(e); this.presos.push(e); }
    if (q) { const d = dist(q, pos); if (d > perto) { v = e.state === 'livre' ? 5 : e.leva ? 1.7 : Math.min(5.6, 1.2 + (d - perto) * 1.3); const a = rumo(pos, q) + (e.preso > 0 ? e.side * 1.2 : 0); e.yaw = gira(e.yaw, a, 1 - Math.exp(-dt * 7)); const x = pos.x, z = pos.z; walk(pos, Math.sin(a) * v * dt, Math.cos(a) * v * dt, e.rad); e.preso = Math.hypot(pos.x - x, pos.z - z) < v * dt * 0.3 ? 0.8 : Math.max(0, (e.preso || 0) - dt); } } else e.yaw = gira(e.yaw, rumo(pos, pl.pos), 1 - Math.exp(-dt * 5));
    if (v > 2.6) e.an.play('Running_C', { speed: v / 4.2 }); else if (v) e.an.play('Walking_D_Skeletons', { speed: 1 }); else e.an.play(e.an.a.G_Rendido ? 'G_Rendido' : 'Idle', { fade: 0.25 });
    pos.y = lerp(pos.y, heightAt(pos.x, pos.z), 1 - Math.exp(-dt * 20)); e.o.rotation.y = e.yaw; e.o.visible = e.dist < 120; const ch = e.dist < 26 ? e.o.userData.personagem?.chao : null; ch?.antes(); e.an.mx.update(dt); ch?.depois(dt, pos, e.yaw, 'pe');
    if (e.state === 'livre' && (e.t > 14 || e.dist > 55) || e.leva && (e.t > 16 || dist(pos, e.leva) < 1.5)) { this.soltar(e); this.tirar(e); } else if (e.state === 'preso' && !e.leva && (e.dist > 48 || this.M.noMar() || pl.dead)) { G.hud.nota(`${e.nomeP || 'O prisioneiro'} escapou`, false); if (e.procurado) this.perdeu(); this.livrar(e); }
  }
  livrar(e, fala) { e.state = 'livre'; e.t = 0; e.leva = null; e.fuga = rumo(this.G.pl.pos, e.pos); if (!this.presos.includes(e)) this.presos.push(e); if (e.procurado) this.perdeu(); if (fala) this.fala(e, fala, 2); }
  asks() {
    const { G } = this, p = G.pl.pos, v = G.vila; if (!v || v.papo || this.pensa || G.enemies.some((e) => e.alive && LUTA.includes(e.state) && dist(e.pos, p) < 12)) return null; const e = this.presos.find((q) => q.state === 'rende' && dist(q.pos, p) < 2.6); if (e) return { t: `Decidir o destino ${e.nomeP ? 'de ' + e.nomeP : e.tipo === 'matador' ? 'do matador' : e.tipo === 'vandalo' ? 'do vândalo' : 'do ladrão'}`, f: () => this.decidir(e, v) };
    const r = v.r, c = r?.cartaz; if (c && dist(c, p) < 2.7 && !this.M.noMar()) { const b = this.b, q = this.do(r.id); if (b.receber?.r === r.id) return { t: `Receber ${b.receber.paga} de ouro por ${b.receber.nome}`, f: () => this.receber() }; return { t: `Ler o cartaz de ${q.nome}`, f: () => this.ler(r, q, v) }; } return null;
  }
  voz(e) { return { id: 'npcs-01', nome: e.nomeP || TIPO[e.tipo].nome, nomeTodo: e.nomeP || TIPO[e.tipo].nome, x: e.pos.x, z: e.pos.z, y: e.pos.y, yaw: e.yaw, posto: { senta: true }, mem: [0, 0, 0], sx: e.o.userData.personagem?.ficha.sexo || 'm', fase: 'posto', hp: 100, alvoV: new THREE.Vector3() }; }
  decidir(e, v) {
    const { G, M } = this, B = G.lendas.b.bando, id = e.o.userData.personagem?.ficha.id, f = POR_ID.get(id), nome = f?.nome.split(' ')[0], fim = () => { v.fecharPapo(); this.soltar(e); }, [a, b] = BOLSO[e.tipo] || BOLSO.ladrao, o = e.bolso ??= Math.round(rr(a, b)), op = [];
    op.push({ t: e.procurado ? 'Prender: vivo vale metade a mais' : `Prender e levar a um guarda (${PRESO[e.tipo]})`, f: () => { v.fecharPapo(); e.state = 'preso'; e.t = 0; this.fala(e, FALA.preso); G.hud.toast('Prisioneiro', 'Leve até um guarda. Se você se afastar, ele foge', 4); } });
    if (!e.procurado) op.push({ t: `Cobrar ${o} de ouro e soltar`, f: () => { fim(); M.ganhar(o, 'O preço de continuar respirando'); this.livrar(e, FALA.livre); M.keep(); } });
    if (!e.procurado) op.push({ t: B ? `Chamar para ${B.nome}` : 'Chamar para o bando', f: () => this.recrutar(e, v, B, id, nome, f) });
    op.push(e.procurado ? { t: 'Acabar com isso aqui', f: () => this.acabar(e, fim) } : { t: 'Deixar ir embora', f: () => { fim(); this.livrar(e, FALA.livre); G.vila?.honra(1); } });
    G.casas.papo(v, this.voz(e), sort(FALA.rende), op, -0.5);
  }
  acabar(e, fim) { fim(); const { G } = this; e.rendido = false; G.enemies.push(e); G.pl.yaw = rumo(G.pl.pos, e.pos); G.fx.blood(e.pos.x, e.pos.y + 1.2, e.pos.z); G.audio.hit(true); e.die(); G.lacos.feito('cruel'); }
  recrutar(e, v, B, id, nome, f) {
    const { G, M } = this, L = G.lendas; if (!B) { G.hud.nota('Funde um bando primeiro: painel Bando', false); return; } if (B.membros.length >= L.max()) { G.hud.nota(`${B.nome} está cheio`, false); return; } if (e.pediu || !id || B.membros.some((m) => m.id === id)) { G.hud.nota('A resposta é não', false); return; }
    e.pediu = true; if (R() > 0.4 + L.grau() * 0.14 + (B.lado === 'vilao' ? 0.2 : 0)) { this.fala(e, FALA.nega); G.hud.nota(`${nome} não quis entrar`, false); return; }
    v.fecharPapo(); this.fala(e, FALA.aceita); B.membros.push({ id, chave: 'fora:' + id, nome, sx: f.sexo, lado: B.lado, r: M.casa, lutas: 0 }); G.lacos.pronto(id); G.audio.horn(); G.hud.toast(`${nome} entrou no bando`, `${B.nome}: ${B.membros.length} de ${L.max()}`, 4); M.keep(); const some = () => { if (e.gone) return; if (!G.lacos.pronto(id)) return setTimeout(some, 300); this.soltar(e); this.tirar(e); }; some();
  }
  entregar(e, n, v) {
    const { G, M } = this; v.dizer(n, sort(FALA.guarda), { prio: 5, humor: 0.7 }); v.gesto?.(n, 'aponta'); e.leva = { x: v.centro.x, z: v.centro.z }; e.t = 0; G.lacos.feito('justica'); if (e.procurado) { this.pegou(e, true); this.receber(); } else M.ganhar(PRESO[e.tipo] || 30, `${TIPO[e.tipo].nome} entregue à guarda`); M.keep();
  }

  // ---------- cartazes ----------
  dia() { return Math.floor((this.G.save.time || 0) / DIA); }
  do(r) { return PROCURADOS[(LUGAR.indexOf(r) + this.dia()) % PROCURADOS.length]; }
  preso(r) { return this.b.feitos[r] === this.dia(); }
  ler(r, q, v) {
    const { G, M } = this, b = this.b, n = { ...this.voz({ pos: { x: r.cartaz.x, y: heightAt(r.cartaz.x, r.cartaz.z), z: r.cartaz.z }, tipo: 'ladrao', yaw: 0, o: { userData: {} } }), nome: 'Procurado', nomeTodo: 'Cartaz do reino' }, sai = { t: 'Deixar para lá', f: () => v.fecharPapo() }, paga = this.paga(q);
    const op = this.preso(r.id) ? [sai] : b.alvo ? [{ t: `Desistir de ${b.alvo.nome}`, f: () => { v.fecharPapo(); this.largar(); } }, sai] : [{ t: `Caçar ${q.nome}`, f: () => { v.fecharPapo(); this.aceitar(r, q, paga); } }, sai];
    G.casas.papo(v, n, this.preso(r.id) ? `${q.nome}: já pagou pelo que fez.` : b.alvo ? `Você já está atrás de ${b.alvo.nome}.` : `${q.nome}. ${q.crime} ${paga} de ouro, e vivo vale metade a mais.`, op, 0); G.audio.noise?.(3200, 1500, 0.12, 0.25);
  }
  paga(q) { return Math.round(q.paga * (1 + (this.G.lendas?.grau() || 0) * 0.12) / 5) * 5; }
  aceitar(r, q, paga) { const p = this.G.lendas.lugar(); if (!p) { this.G.hud.nota('Ninguém sabe onde está agora. Volte mais tarde', false); return; } this.limpar(); this.b.alvo = { i: PROCURADOS.indexOf(q), nome: q.nome, r: r.id, x: p.x, z: p.z, paga, dia: this.dia() }; this.G.audio.horn(); this.G.hud.toast(q.nome, `Siga a marca na bússola, a ${Math.round(dist(p, this.G.pl.pos) / 5) * 5} m`, 5); this.M.keep(); }
  largar() { this.limpar(); this.b.alvo = null; this.M.keep(); }
  perdeu() { this.cena = null; this.b.alvo = null; this.G.hud.toast('O rastro sumiu', 'O cartaz continua no portão', 4); this.M.keep(); }
  limpar() { const c = this.cena; this.cena = null; if (!c) return; for (const e of c.L) if (e.alive && !e.gone && !e.rendido) this.tirar(e); this.G.enemies = this.G.enemies.filter((e) => !e.gone); }
  montar(a) {
    const { G } = this, q = PROCURADOS[a.i], sis = G.elenco?.sis; if (!this.M.fab || !G.lacos.pronto(q.id)) return; const e = this.novo(sis?.corpoDe(q.id) ? q.id : null, 'warrior', a.x, a.z, 'cartaz', false); e.procurado = q; e.nomeP = q.nome; e.max = e.hp = Math.round(e.max * 2.5); e.forca *= 1.25; e.raio = 60; const L = [e], n = 2 + ((G.bandoVivo?.length || 0) > 1 ? 1 : 0); this.cena = { a, q, L, alvo: e };
    for (let i = 0; i < n; i++) for (let k = 0; k < 30; k++) { const w = R() * 6.28, d = rr(2.5, 6), x = a.x + Math.sin(w) * d, z = a.z + Math.cos(w) * d, h = heightAt(x, z); if (h < 0.8 || blocked(x, h + 1, z) || L.some((o) => dist(o.pos, { x, z }) < 1.5)) continue; L.push(this.novo(null, 'minion', x, z, 'cartaz', false)); break; }
  }
  pegou(e, vivo) { // morto ou entregue: o prêmio espera no quadro; vivo, o guarda paga na hora
    const b = this.b, a = b.alvo, q = e.procurado; if (!a || !q) return; this.cena = null; b.alvo = null; b.feitos[a.r] = a.dia; b.receber = { r: a.r, nome: q.nome, paga: Math.round(a.paga * (vivo ? 1.5 : 1)), arma: q.arma }; this.telas.clear(); if (!vivo) this.G.hud.toast(`${q.nome} caiu`, `Receba o prêmio no quadro do portão de ${NOMER[a.r]}`, 5); this.M.keep();
  }
  receber() { const b = this.b, x = b.receber; if (!x) return; b.receber = null; const { G, M } = this; M.ganhar(x.paga, `Prêmio por ${x.nome}`); G.audio.horn(); G.lacos.feito('justica'); G.vila?.honra(3); G.lendas.s.renome += 2; if (x.arma) { const tem = M.bolsa.itens.some((i) => i.i === x.arma); setTimeout(() => G.arsenal.achou(tem ? sort(['ulf', 'larga', 'guerram', 'mammen', 'folha']) : x.arma, `Era de ${x.nome}. Está no seu inventário`), 1800); } M.keep(); }
  destino() { const a = this.b.alvo, x = this.b.receber, { G, M } = this; if (G.alem || M.noMar()) return null; if (a?.r === M.casa) { const e = this.cena?.alvo; return e ? e.rendido ? e.state === 'preso' ? G.vila?.r?.cartaz || null : { x: e.pos.x, z: e.pos.z } : { x: e.pos.x, z: e.pos.z } : a; } return x?.r === M.casa ? G.vila?.r?.cartaz || null : null; }
  meta() { const a = this.b.alvo, x = this.b.receber, { G, M } = this; if (M.noMar()) return null; const p = this.presos.find((e) => e.state === 'preso' && !e.leva); if (p && !p.procurado) return ['Prisioneiro', 'Leve até um guarda de qualquer portão']; if (a) { const t = `Procurado: ${a.nome}`; if (a.r !== M.casa) return [t, `Anda por ${NOMER[a.r]}`]; const e = this.cena?.alvo; return [t, e?.state === 'preso' ? 'Leve até um guarda' : e?.rendido ? 'Rendido. Decida o que fazer' : e ? 'Vivo vale metade a mais' : `a ${Math.round(dist(a, G.pl.pos))} m, siga a marca da bússola`]; } return x?.r === M.casa ? ['Prêmio à espera', `${x.paga} de ouro no quadro do portão`] : null; }
  pintar(r) { // o cartaz é desenhado quando você chega perto
    const c = r.cartaz, q = this.do(r.id), feito = this.preso(r.id), k = `${q.id}|${feito}|${!!this.foto}`; if (this.telas.get(r.id) === k) return; this.telas.set(r.id, k); const T = document.createElement('canvas'); T.width = 384; T.height = 512; const g = T.getContext('2d'), h = (n) => { const x = Math.sin(n * 91.7) * 43758.5; return x - Math.floor(x); }; g.fillStyle = '#d8c194'; g.fillRect(0, 0, 384, 512); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${h(i) < 0.5 ? '96,62,26' : '250,232,190'},${0.02 + h(i + 9) * 0.05})`; g.beginPath(); g.arc(h(i + 1) * 384, h(i + 2) * 512, 4 + h(i + 3) * 34, 0, 7); g.fill(); } const v = g.createRadialGradient(192, 256, 150, 192, 256, 330); v.addColorStop(0, '#0000'); v.addColorStop(1, '#4a2a0cb0'); g.fillStyle = v; g.fillRect(0, 0, 384, 512);
    g.textAlign = 'center'; g.fillStyle = '#2a1608'; const txt = (s, y, t, w = 700) => { let z = t; do g.font = `${w} ${z--}px "Grenze Gotisch",Georgia,serif`; while (g.measureText(s).width > 344 && z > 12); g.fillText(s, 192, y); }; txt('PROCURADO', 62, 64); g.strokeStyle = '#2a1608'; g.lineWidth = 4; g.strokeRect(72, 84, 240, 240); if (this.foto) { const i = PROCURADOS.indexOf(q), s = this.foto.height; g.save(); g.filter = 'brightness(1.75) sepia(.7)'; g.drawImage(this.foto, i * s, 0, s, s, 74, 86, 236, 236); g.restore(); } txt(q.nome, 372, 42); txt(q.crime, 408, 22, 500); txt(`${this.paga(q)} de ouro`, 466, 48); if (feito) { g.save(); g.translate(192, 230); g.rotate(-0.4); g.strokeStyle = g.fillStyle = '#8f1d12'; g.lineWidth = 7; g.strokeRect(-150, -44, 300, 84); g.font = '700 58px "Grenze Gotisch",Georgia,serif'; g.fillText('PAGOU', 0, 20); g.restore(); }
    const t = new THREE.CanvasTexture(T); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = c.folha.material; if (c.tela) m.map.dispose(); c.tela = true; m.map = t; c.folha.visible = true;
  }
  atualizar(dt) {
    const { G, M } = this; for (const e of [...this.presos]) if (e.gone) this.soltar(e); else if (G.mode === 'play' && !G.alem) this.mover(e, dt); if (G.mode !== 'play' || G.alem || (this.t += dt) < 0.4) return; this.t = 0; const p = G.pl.pos, v = G.vila, r = v?.r, a = this.b.alvo; if (r?.cartaz && dist(r.cartaz, p) < 45) this.pintar(r);
    if (a && a.r === M.casa && !M.noMar() && !G.pl.dead) { const d = dist(a, p), c = this.cena; if (!c && d < 46) this.montar(a); else if (c && !c.alvo.rendido) { if (c.alvo.gone && c.alvo.alive === false && b0(c)) this.cena = null; else if (d > 125) this.limpar(); if (!c.disse && LUTA.includes(c.alvo.state)) { c.disse = true; G.hud.toast(c.q.nome, 'Procurado em ' + NOMER[a.r], 3); this.fala(c.alvo, [c.q.grito], 4); } } }
    if (v?.npcs) for (const e of this.presos) if (e.state === 'preso' && !e.leva) { const n = v.npcs.find((o) => o.guarda && !o.oculto && o.fase !== 'caido' && dist(o, e.pos) < 6); if (n) this.entregar(e, n, v); }
  }
}
const b0 = (c) => !c.alvo.procurado || c.alvo.gone;
