// Controle (Xbox, PlayStation, Switch e genéricos USB). Traduz o controle para os mesmos comandos do teclado: nenhuma regra do jogo muda aqui.
const $ = (s) => document.querySelector(s), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TELAS = ['conta', 'herdeiro', 'loja', 'mochila', 'bando', 'obra', 'amigos', 'menu'], RODA = ['mochila', 'bando', 'obra', 'amigos', 'mapa'];
// ordem do padrão dos navegadores: 0 baixo, 1 direita, 2 esquerda, 3 cima, 4-5 ombros, 6-7 gatilhos, 8 e 9 centro, 10-11 cliques dos direcionais, 12-15 setas
const NOMES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3'], play: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3'],
  nin: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'L3', 'R3'], outro: ['1', '2', '3', '4', 'L1', 'R1', 'L2', 'R2', 'Select', 'Start', 'L3', 'R3'],
};
const PASSOS = ['Pular (botão de baixo)', 'Rolar e voltar (botão da direita)', 'Agir (botão da esquerda)', 'Comer ou provocar (botão de cima)', 'Arco (ombro esquerdo)', 'Golpe leve (ombro direito)', 'Escudo (gatilho esquerdo)', 'Golpe (gatilho direito)', 'Construir (Select)', 'Pausa (Start)', 'Correr (aperte o direcional esquerdo)', 'Câmera (aperte o direcional direito)', 'Seta para cima', 'Seta para baixo', 'Seta para a esquerda', 'Seta para a direita', 'Direcional direito para a direita', 'Direcional direito para baixo'];
const ler = (k, d) => { try { return JSON.parse(localStorage.getItem('vk-controle-' + k)) ?? d; } catch { return d; } }, guardar = (k, v) => { try { localStorage.setItem('vk-controle-' + k, JSON.stringify(v)); } catch { /* sem memória no navegador */ } };
const marcaDe = (id) => /xbox|045e|xinput/i.test(id) ? 'xbox' : /054c|dualsense|dualshock|playstation|^wireless controller/i.test(id) ? 'play' : /057e|joy-con|switch/i.test(id) ? 'nin' : 'outro';

export class Controle {
  constructor(G, { pausar, jogar, paineis, touch }) {
    Object.assign(this, { G, pausar, jogar, paineis, touch, ativo: false, id: null, marca: 'xbox', antes: [], b: [], op: -1, rep: 0, dir: null, corre: false, vibra: ler('vibra', true), inverte: ler('inverte', false) }); G.controle = this;
    addEventListener('gamepadconnected', (e) => { this.ligar(e.gamepad); G.hud.nota('Controle conectado', true); });
    addEventListener('gamepaddisconnected', (e) => { if (e.gamepad.id !== this.id) return; this.soltar(); this.usar(false); this.id = null; if (G.mode === 'play') pausar(); G.hud.nota('Controle desconectado'); });
    const outro = () => this.usar(false); addEventListener('keydown', outro); addEventListener('mousedown', outro); addEventListener('touchstart', outro, { passive: true }); addEventListener('mousemove', (e) => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 12) outro(); });
    for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { if (G.audio.c?.state === 'suspended') G.audio.c.resume(); }); // o navegador só libera o som com clique ou tecla
    this.montar();
  }
  nome(i) { return (this.mapa ? NOMES.outro : NOMES[this.marca])[i]; }
  montar() { // ajuda e opções no menu, só com o controle em uso
    const d = this.ajuda = document.createElement('dl'); d.className = 'keys ctl'; $('#menu .keys.pc').after(d); const o = $('#opts'), b = (t, f, v) => { const x = document.createElement('button'); x.className = 'ctl'; x.textContent = t; if (v !== undefined) x.setAttribute('aria-pressed', v); x.onclick = () => f(x); o.append(x); };
    b('Vibração', (x) => { x.setAttribute('aria-pressed', this.vibra = !this.vibra); guardar('vibra', this.vibra); this.treme(0.8); }, this.vibra); b('Inverter câmera', (x) => { x.setAttribute('aria-pressed', this.inverte = !this.inverte); guardar('inverte', this.inverte); }, this.inverte); b('Configurar botões', () => this.configurar());
  }
  escrever() {
    const n = (i) => this.nome(i), L = [['Direcional esquerdo', `andar; de leve, caminha. Aperte (${n(10)}) para correr`], ['Direcional direito', `olhar em volta; aperte (${n(11)}) para travar a mira num inimigo ou, sem luta, aproximar e afastar`], [`${n(7)} ou ${n(5)}`, 'golpe, até três golpes seguidos'], [n(6), 'escudo; no último instante, apara o golpe'], [n(4), 'segure para puxar o arco, solte para atirar'], [n(0), 'pular; confirmar nos menus'], [n(1), 'rolar; voltar nos menus'], [n(2), 'agir: conversar, acender, embarcar, tirar a pele, enterrar'], [n(3), 'provocar um morador; comer quando ferido'], ['Setas', 'cima: mapa; direita: inventário; esquerda: tripulação; baixo: cavalo'], ['Na conversa', `setas para cima e para baixo escolhem, ${n(0)} confirma`], [n(8), 'construir'], [`${n(4)} e ${n(5)}`, 'nos painéis, passam para o próximo (Jogar junto fica aqui)'], ['No navio', `direcional esquerdo no leme, ${n(7)} dispara, ${n(6)} protege`], [n(9), 'pausa']];
    this.ajuda.replaceChildren(...L.flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; }));
  }
  texto(s) { // as dicas do jogo falam de teclas; com o controle na mão, falam dos botões dele
    if (!this.ativo || !s) return s; const n = (i) => this.nome(i);
    return s.replace('W e S controlam a velocidade, A e D o leme', 'Direcional esquerdo: cima e baixo mudam a velocidade, os lados viram o leme').replace('Shift galopa, Espaço salta, E desce. H assobia e ele vem', `Aperte o direcional esquerdo para galopar, ${n(0)} salta, ${n(2)} desce. Seta para baixo assobia e ele vem`).replace('E marca, R gira, B desiste', `${n(0)} marca, ${n(3)} gira, ${n(1)} desiste`)
      .replace('W A S D para andar, mouse para olhar', 'Direcional esquerdo anda, direito olha em volta').replace('Responda com as teclas 1 a 5', `Escolha com as setas, ${n(0)} confirma`).replace('Shift corre, Espaço pula', `Aperte o direcional esquerdo para correr, ${n(0)} pula`).replace(/\bClique\b(?= (dispara|usa|para))/g, n(7)).replace(/\bbotão direito\b/g, n(6)).replace(/([Aa])perte E\b/g, `$1perte ${n(2)}`).replace(/([Tt])oque em (Usar|Agir)/g, `Aperte ${n(2)}`).replace(/([Aa])perte H\b/g, '$1perte a seta para baixo').replace(/([Tt])oque em Cavalo/g, 'Aperte a seta para baixo').replace(/\bQ (?=(se )?esquiva)/g, n(1) + ' ').replace(/\btecla I\b|\bbotão Itens\b/g, 'seta para a direita').replace(/\btecla C\b|\bbotão Bando\b/g, 'seta para a esquerda');
  }
  usar(v) { // troca as legendas da tela entre teclado e controle
    if (this.ativo === v) return; this.ativo = v; document.body.classList.toggle('controle', v); if (v) this.escrever(); else { this.marcarOp(-1); this.soltar(); }
    const [a, b, c] = [$('#ask kbd'), ...document.querySelectorAll('#trato p kbd')]; a.textContent = b.textContent = v ? this.nome(2) : 'E'; c.textContent = v ? this.nome(3) : 'R';
  }
  ligar(p) { if (this.id === p.id) return; this.id = p.id; this.marca = marcaDe(p.id); this.mapa = ler('mapa', {})[p.id] || null; this.cru = p.mapping !== 'standard' && !this.mapa; this.repouso = [...p.axes]; this.antes = []; if (this.ativo) { this.ativo = false; this.usar(true); } }
  soltar() { const I = this.G.input; I.cx = I.cy = 0; this.corre = I.cs = false; if (this.b[6]) I.block = false; if (this.b[4]) I.arco = false; this.b = []; }
  treme(k) { if (!this.ativo || !this.vibra || k < 0.12) return; const p = this.pad; try { p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 60 + k * 220, strongMagnitude: clamp(k, 0, 1), weakMagnitude: clamp(k * 0.7, 0, 1) })?.catch?.(() => 0); } catch { /* sem motor */ } }

  // ---------- leitura ----------
  valores(p) { // devolve os 16 botões e os 4 eixos no padrão, seja qual for o controle
    const eixo = (i) => p.axes[i] || 0, val = (m) => !m ? 0 : m.t === 'b' ? p.buttons[m.i]?.value || +!!p.buttons[m.i]?.pressed : Math.abs(m.r) > 1.05 ? +(Math.abs(eixo(m.i) - m.v) < 0.1) : clamp((eixo(m.i) - m.r) / (m.v - m.r), 0, 1); const M = this.mapa;
    if (M) return { b: M.slice(0, 16).map(val), e: [eixo(0), eixo(1), ...[16, 17].map((k) => (M[k]?.t === 'a' ? clamp((eixo(M[k].i) - M[k].r) * Math.sign(M[k].v - M[k].r), -1, 1) : 0))] };
    const b = Array.from({ length: 16 }, (_, i) => p.buttons[i]?.value || +!!p.buttons[i]?.pressed); if (this.cru && p.axes.length > 9) { const h = Math.round((eixo(9) + 1) * 3.5); if (Math.abs(eixo(9)) <= 1.01) { b[12] ||= +[7, 0, 1].includes(h); b[15] ||= +[1, 2, 3].includes(h); b[13] ||= +[3, 4, 5].includes(h); b[14] ||= +[5, 6, 7].includes(h); } } // setas dos controles antigos
    return { b, e: this.cru && p.axes.length > 5 ? [eixo(0), eixo(1), eixo(2), eixo(5)] : [0, 1, 2, 3].map(eixo) };
  }
  haste(x, y, morta = 0.16) { const m = Math.hypot(x, y); if (m < morta) return [0, 0, 0]; const k = Math.min(1, (m - morta) / (0.94 - morta)); return [x / m * k, y / m * k, k]; }
  quadro(dt) {
    const L = [...(navigator.getGamepads?.() || [])].filter((p) => p?.connected && (p.buttons.length > 5)); if (!L.length) { if (this.ativo) this.usar(false); return; } const p = this.pad = L.reduce((a, q) => (q.timestamp > a.timestamp ? q : a)); this.ligar(p);
    if (this.passo !== undefined) return this.capturar(p);
    const { G } = this, I = G.input, { b, e } = this.valores(p), antes = this.b, on = this.b = b.map((v, i) => v > (antes[i] ? 0.3 : 0.45)), novo = (i) => on[i] && !antes[i], fim = (i) => !on[i] && antes[i], [mx, my, mk] = this.haste(e[0], e[1]), [vx, vy, vk] = this.haste(e[2], e[3], 0.12);
    if (!this.ativo) { if (!on.some((v, i) => v && !antes[i]) && mk < 0.35 && vk < 0.35) return; this.usar(true); if (this.cru && !this.avisou) { this.avisou = 1; G.hud.nota('Botões trocados? Na pausa, use Configurar botões'); } }
    if (this.modo !== G.mode) { this.modo = G.mode; this.espera = true; this.marcarOp(-1); } if (this.espera && !on.some(Boolean)) this.espera = false; // o botão que abriu a tela não age dentro dela
    if (G.mode !== 'play') { I.cx = I.cy = 0; I.cs = this.corre = false; if (fim(6)) I.block = false; if (fim(4)) I.arco = false; return this.menu(dt, novo, on, mx, my, vy); }
    I.cx = mx; I.cy = -my; if (novo(10)) this.corre = !this.corre; if (mk < 0.45) this.corre = false; I.cs = this.corre;
    if (vk) { const k = vk * vk * (I.arco ? 0.42 : 1), s = dt / Math.max(vk, 1e-3); G.cam.yaw -= vx * k * 3.3 * s; G.cam.pitch = clamp(G.cam.pitch + vy * k * 2.1 * s * (this.inverte ? -1 : 1), -0.5, 1.25); G.cam.mexeu = G.time; }
    if (this.espera) return; const h = G.apertar, P = G.construcao?.planta;
    if (P) { if (novo(0) || novo(7)) G.construcao.marcar(); else if (novo(1)) G.construcao.largar(); else if (novo(3)) h('gira'); if (novo(9)) this.pausar(); return; }
    const ops = this.opcoes(); if (!ops.length) this.op = -1; else if (novo(12) || novo(13)) this.marcarOp(this.op < 0 ? (novo(13) ? 0 : ops.length - 1) : (this.op + (novo(13) ? 1 : -1) + ops.length) % ops.length); else if (this.op >= 0) { const s = ops.find((x) => x.classList.contains('foco')); if (!s) this.marcarOp(Math.min(this.op, ops.length - 1)); }
    if (novo(0)) { if (this.op >= 0 && ops[this.op]) { h('op' + ops[this.op].dataset.o); this.marcarOp(-1); } else h('jump'); }
    if (novo(1)) { if (this.op >= 0) this.marcarOp(-1); else h('dodge'); } if (novo(2)) h('use'); if (novo(3)) h('prov'); if (novo(5) || novo(7)) h('attack');
    if (novo(6)) I.block = true; if (fim(6)) I.block = false; if (novo(4)) I.arco = true; if (fim(4)) I.arco = false; if (novo(8)) h('obra'); if (novo(11)) if (G.trava?.alvo || G.trava?.achar(16, 1.2)) h('trava'); else { const d = [4, 5.6, 8], c = G.cam; c.dist = d[(d.findIndex((x) => x >= c.dist - 0.3) + 1) % 3]; }
    if (!ops.length) { if (novo(12)) h('mapa'); if (novo(13)) h('cavalo'); } if (novo(14)) h('bando'); if (novo(15)) h('mochila'); if (novo(9)) this.pausar();
  }
  opcoes() { return $('#trato').hidden ? [] : [...document.querySelectorAll('#trato .ex button')]; }
  marcarOp(i) { this.op = i; this.opcoes().forEach((b, k) => b.classList.toggle('foco', k === i)); }

  // ---------- menus ----------
  menu(dt, novo, on, mx, my, vy) {
    const { G } = this, tela = TELAS.map((t) => $('#' + t)).find((e) => e && !e.hidden && e.offsetWidth); if (vy && tela) this.rolar(tela, vy * dt * 900); if (this.espera) return;
    if (novo(1)) return this.voltar(tela); if (novo(9)) { if (G.mode === 'pause' && tela?.id === 'menu') this.jogar(); else if (this.paineis.includes(G.mode)) G.mundo.fechar(); else if (tela?.id === 'menu' && !$('#btns').hidden) this.jogar(); return; }
    if ((novo(4) || novo(5)) && RODA.includes(G.mode)) { const i = RODA.indexOf(G.mode), p = RODA[(i + (novo(5) ? 1 : RODA.length - 1)) % RODA.length]; G.mundo.fechar(); G.apertar(p); return; }
    if (!tela) return; const L = [...tela.querySelectorAll('button,input,a[href],summary')].filter((e) => !e.disabled && e.offsetParent && e.getClientRects().length); if (!L.length) return;
    let a = L.includes(document.activeElement) ? document.activeElement : null; const meio = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r]; };
    if (!a) { const u = this.onde; a = u && u[2] === tela.id ? L.reduce((x, e) => { const [q, w] = meio(e), d = Math.hypot(q - u[0], w - u[1]); return d < x[0] ? [d, e] : x; }, [1e9, L[0]])[1] : tela.querySelector('.itens button:not(:disabled)') || tela.querySelector('button.main') || L[0]; if (!L.includes(a)) a = L[0]; this.focar(a, tela); } // a lista foi refeita: continua no vizinho mais próximo
    const d = on[12] || my < -0.6 ? 'c' : on[13] || my > 0.6 ? 'b' : on[14] || mx < -0.6 ? 'e' : on[15] || mx > 0.6 ? 'd' : null; if (d !== this.dir) { this.dir = d; this.rep = 0; } if (d && (this.rep -= dt) <= 0) {
      this.rep = this.ja === d ? 0.13 : 0.36; this.ja = d; const [x, y, r] = meio(a), v = d === 'c' || d === 'b', s = d === 'c' || d === 'e' ? -1 : 1; let m = null, md = 1e9;
      for (const e of L) { if (e === a) continue; const [ex, ey, q] = meio(e), f = (v ? ey - y : ex - x) * s; if (f < 6) continue; const lado = v ? Math.max(0, q.left - r.right, r.left - q.right) + Math.abs(ex - x) * 0.12 : Math.max(0, q.top - r.bottom, r.top - q.bottom) * 6 + Math.abs(ey - y) * 0.5, fora = !v && (q.top >= r.bottom || q.bottom <= r.top) ? 1500 : 0, n = f + lado * 2.2 + fora; /* para os lados, primeiro quem está na mesma linha */ if (n < md) { md = n; m = e; } } if (m) this.focar(m, tela);
    } if (!d) this.ja = null;
    if (novo(0)) { const r = meio(a); this.onde = [r[0], r[1], tela.id]; if (a.id === 'go') this.jogar(); else a.click(); }
  }
  focar(e, tela) { e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); this.onde = [r.left + r.width / 2, r.top + r.height / 2, tela.id]; }
  rolar(tela, y) { const l = tela.querySelector('.itens'); (l && l.scrollHeight > l.clientHeight + 4 && !l.hidden ? l : tela).scrollBy(0, y); }
  voltar(tela) {
    const { G } = this; if (this.paineis.includes(G.mode)) { if (G.mode === 'herdeiro') $('#h-volta').click(); else G.mundo.fechar(); return; }
    if (tela?.id === 'conta') { const v = [...tela.querySelectorAll('[data-c=voltar],[data-c=sem]')].find((x) => x.offsetParent); v?.click(); return; } if (G.mode === 'pause') this.jogar();
  }

  // ---------- controles genéricos: a pessoa aperta cada botão uma vez ----------
  configurar() { const e = this.caixa ||= (() => { const s = document.createElement('section'); s.id = 'botoes'; s.className = 'screen'; s.innerHTML = '<h2>Configurar botões</h2><p>Aperte no controle:</p><p class="qual"></p><small>Se o seu controle não tem este botão, pule.</small><div class="row"><button data-x="pula">Pular este</button><button data-x="fora">Cancelar</button><button data-x="fabrica">Voltar ao original</button></div>'; document.body.append(s); s.addEventListener('click', (v) => { const k = v.target.dataset?.x; if (k === 'pula') this.anotar(null); if (k === 'fora') this.terminar(); if (k === 'fabrica') { const m = ler('mapa', {}); delete m[this.id]; guardar('mapa', m); this.recarregar(); this.terminar(); } }); return s; })(); if (!this.pad) return; e.hidden = false; this.passo = 0; this.novos = []; this.livre = false; this.repouso = [...this.pad.axes]; this.diz(); }
  recarregar() { const p = this.pad; this.id = null; if (p) this.ligar(p); this.escrever(); this.ativo = !this.ativo; this.usar(!this.ativo); }
  diz() { this.caixa.querySelector('.qual').textContent = PASSOS[this.passo]; }
  terminar() { this.passo = undefined; this.caixa.hidden = true; this.espera = true; this.b = Array(16).fill(true); }
  capturar(p) { // espera soltar tudo, depois o primeiro botão ou eixo que se mexer
    const R = this.repouso, bt = p.buttons.findIndex((x) => x.pressed || x.value > 0.6), ex = p.axes.findIndex((v, i) => i > (this.passo > 15 ? 1 : -1) && Math.abs(v - (R[i] || 0)) > (Math.abs(R[i]) > 1.05 ? 0.2 : 0.6)); if (bt < 0 && ex < 0) { this.livre = true; return; } if (!this.livre) return; this.livre = false;
    if (this.passo > 15) { if (ex >= 0) this.anotar({ t: 'a', i: ex, r: R[ex], v: p.axes[ex] }); return; } if (bt >= 0) this.anotar({ t: 'b', i: bt }); else if (ex > 1) this.anotar({ t: 'a', i: ex, r: R[ex], v: p.axes[ex], hat: 1 });
  }
  anotar(m) { this.novos[this.passo] = m; if (++this.passo < PASSOS.length) return this.diz(); const t = ler('mapa', {}); t[this.id] = this.novos; guardar('mapa', t); this.terminar(); this.recarregar(); this.G.hud.nota('Botões configurados', true); }
}
