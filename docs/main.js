// Laço principal: câmera, entrada, missão, interface e renderização.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { buildWorld, setTime, heightAt, slopeAt, collide, regiao, tune, blocked, SITES, START, U, clamp, lerp, onda, soloAt } from './world.js';
import { Cenario } from './cenario/materiais.js';
import { loadModels, Player, Draugr } from './actors.js';
import { FX, Sound } from './fx.js';
import { prepararElenco } from './chars/integracao.js';
import { Atmosfera } from './cenario/atmosfera.js';
import { Monitor } from './chars/monitor.js';
import { erguer } from './mundo/reinos.js';
import { Controle } from './controle.js'; import { recuar, vao } from './mundo/olho.js'; import { cobrir, avancar } from './mundo/cobertas.js'; import { Trava } from './mundo/trava.js'; import { Mundo, PAINEIS } from './mundo/mundo.js';
import { Contas, temSaga } from './mundo/conta.js'; import { Guarda } from './mundo/guarda.js';
import { aquecer, compilar } from './cenario/preparo.js'; import { FOLGA, folga } from './chars/fusao.js';
import { assentarMundo } from './cenario/assentar.js';
import { iluminar } from './cenario/luzes.js'; import { Miudo } from './cenario/miudo.js'; import { fora } from './mundo/foras.js'; import { difuso } from './cenario/realce.js'; import { mirar } from './mundo/flechas.js';

const $ = (s) => document.querySelector(s), body = document.body;
const touch = matchMedia('(pointer:coarse)').matches; body.classList.toggle('touch', touch);
const store = { get(k) { let t; try { t = localStorage.getItem('hrafnvik.' + k); return JSON.parse(t); } catch { try { if (t && k.startsWith('save')) localStorage.setItem('hrafnvik.reserva.defeito', t); } catch { /* sem espaço */ } return null; } }, set(k, v) { try { localStorage.setItem('hrafnvik.' + k, JSON.stringify(v)); return true; } catch { return false; /* sem armazenamento */ } } };
// lin: linhas de imagem desenhadas (720 = HD, 1080 = Full HD, 2160 = 4K), limitadas à tela; extra: desenha acima da tela e reduz, para bordas mais limpas
const Q = { baixa: { lin: 720, grass: 7000, shadow: 1024, bloom: false, nitidez: 0.35, vies: 1 }, media: { lin: 1080, grass: touch ? 14000 : 48000, shadow: touch ? 1536 : 2048, bloom: true, nitidez: 0.5, vies: 1 }, alta: { lin: 2160, extra: 1.5, grass: touch ? 30000 : 95000, shadow: touch ? 2048 : 4096, bloom: true, nitidez: 0.4, vies: 1.5 } };
const LINHAS_MIN = 720; // a resolução automática nunca desce abaixo de HD (ou da própria tela, se ela for menor)
let qn = store.get('imagem'); if (!Q[qn]) qn = 'media';

// ---------- renderização ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('#c'), powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0xffffff, 0.005);
const camera = new THREE.PerspectiveCamera(58, 1, 0.12, 1900);
const hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(); scene.add(hemi, sun, sun.target);
sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 260 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06; sun.shadow.radius = 2.5;
const lamps = [0, 1, 2].map(() => { const l = new THREE.PointLight('#ff8a3a', 0, 20, 1.7); scene.add(l); return l; });
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: touch ? 2 : 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.65, 1.0);
const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uLow: { value: 0 }, uNit: { value: 0.5 }, uPx: { value: new THREE.Vector2(1, 1) } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform sampler2D tDiffuse;uniform float uLow,uNit;uniform vec2 uPx;varying vec2 v;void main(){vec3 c=texture2D(tDiffuse,v).rgb,a1=texture2D(tDiffuse,v+vec2(uPx.x,0.)).rgb,a2=texture2D(tDiffuse,v-vec2(uPx.x,0.)).rgb,a3=texture2D(tDiffuse,v+vec2(0.,uPx.y)).rgb,a4=texture2D(tDiffuse,v-vec2(0.,uPx.y)).rgb;vec3 mn=min(c,min(min(a1,a2),min(a3,a4))),mx=max(c,max(max(a1,a2),max(a3,a4)));vec3 k=sqrt(clamp(min(mn,1.-mx)/max(mx,vec3(1e-3)),0.,1.))*-.2*uNit;c=clamp((c+(a1+a2+a3+a4)*k)/(1.+4.*k),mn*.85,mix(mx,vec3(1.),.08));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.12-uLow*.75);c=mix(c,c*c*(3.-2.*c),.28);vec2 q=v-.5;c*=1.-dot(q,q)*.75;gl_FragColor=vec4(c,1.);}' });
const atmosfera = new Atmosfera(camera, U); composer.addPass(new RenderPass(scene, camera)); composer.addPass(atmosfera); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(grade);
let scale = 1, teto = 1, noPiso = false, poupa = 0; const ritmo = { mau: 0, bom: 0, espera: 4, subiu: false };
function resize() {
  const w = innerWidth, h = innerHeight; if (!w || !h) return; const q = Q[qn], menor = Math.min(w, h), tela = devicePixelRatio || 1, cheio = Math.min(Math.max(tela, q.extra || 0), q.lin / menor), piso = Math.min(cheio, tela, LINHAS_MIN / menor), pr = Math.max(piso, cheio * scale); noPiso = pr <= piso * 1.001;
  renderer.setPixelRatio(pr); renderer.setSize(w, h, false); composer.setPixelRatio(pr); composer.setSize(w, h); grade.uniforms.uPx.value.set(1 / renderer.domElement.width, 1 / renderer.domElement.height); camera.aspect = w / h; camera.updateProjectionMatrix(); if (G.fx) for (const p of [G.fx.hot, G.fx.dull]) p.m.uniforms.uH.value = h * pr * 0.9;
}
function sombra(n) { if (sun.shadow.mapSize.x === n) return; sun.shadow.mapSize.set(n, n); sun.shadow.map?.dispose(); sun.shadow.map = null; }
function poupar(n) { // sem fôlego e já no piso de HD: corta efeitos, não a nitidez
  poupa = n; const q = Q[qn]; U.uDet.value = qn === 'baixa' || n > 1 ? 0 : 1; atmosfera.enabled = qn !== 'baixa' && n < 2; atmosfera.qualidade(qn === 'alta' && n < 1); atmosfera.espelhos = n < 1 && !(touch && qn !== 'alta'); sombra(n < 1 ? q.shadow : Math.min(q.shadow, 1024)); G.world?.setGrass(n < 1 ? q.grass : Math.round(q.grass * (n < 2 ? 0.5 : 0.25))); G.world?.quadro(camera.position, true);
}
function setQ(n) { qn = n; store.set('imagem', n); scale = teto = 1; ritmo.espera = 4; ritmo.mau = ritmo.bom = 0; const q = Q[n]; bloom.enabled = q.bloom; grade.uniforms.uNit.value = q.nitidez; U.uDet.value = n === 'baixa' ? 0 : 1; poupar(0); document.querySelectorAll('[data-q]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.q === n)); resize(); }
function ajustarRitmo(f, cpu = 0) { // uma medida a cada 1,2 s de jogo, mirando 60 quadros. Só corta nitidez se isso render quadros; se não render, devolve
  const r = ritmo, meta = 50; if (f < meta) {
    r.bom = 0; if (++r.mau < (f < 34 ? 1 : 2)) return; r.mau = 0; if (r.inutil > performance.now() || cpu > 700 / f) return; // quem segura não é a placa de vídeo
    if (r.base && r.cortes >= 2 && f < r.base * 1.08) { r.cortes = r.base = 0; r.inutil = performance.now() + 90000; scale = Math.min(1, teto); if (poupa) poupar(0); resize(); return; }
    r.base ||= f; r.cortes = (r.cortes || 0) + 1; if (r.subiu) { teto = scale / 1.15 + 1e-3; r.subiu = false; } if (!noPiso) { scale *= f < 34 ? 0.8 : 0.88; resize(); } else if (f < 42 && poupa < 2) poupar(poupa + 1);
  } else { r.mau = 0; r.base = r.cortes = 0; if (f > 56 && scale < Math.min(1, teto)) { if (++r.bom >= 7) { r.bom = 0; scale = Math.min(1, teto, scale * 1.15); r.subiu = true; resize(); } } else { r.bom = 0; if (f > 56) r.subiu = false; } }
}
// qual placa o navegador está usando de verdade
const placa = (() => { try { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); return { nome: (n.match(/ANGLE \([^,]*, ?([^,]*?)(?: \(0x| Direct3D| OpenGL|,|\))/)?.[1] || n).slice(0, 60), sem: /swiftshader|llvmpipe|software|basic render/i.test(n), fraca: !/arc/i.test(n) && /intel|radeon(\(tm\))? (vega \d+ )?graphics|vega \d+ graphics/i.test(n) }; } catch { return { nome: '?' }; } })();
function avisarPlaca() { // o mais comum em computador com placa boa: o navegador escolhe o vídeo integrado, ou nenhum
  if (touch || (!placa.sem && !placa.fraca)) return; const d = document.createElement('details'); d.id = 'placa'; d.open = !!placa.sem; const q = (t, e) => { const x = document.createElement(e); x.textContent = t; d.append(x); };
  q(placa.sem ? 'O jogo está sem placa de vídeo e vai ficar lento. Veja como ligar' : `O jogo está usando ${placa.nome}. Tem outra placa de vídeo? Veja como usar`, 'summary'); if (placa.sem) q('No Chrome ou Edge, abra Configurações, Sistema, ligue "Usar aceleração gráfica quando disponível" e reinicie o navegador.', 'p');
  q('No Windows, abra Configurações, Sistema, Tela, Elementos gráficos. Adicione o navegador, clique em Opções e escolha "Alto desempenho". Depois feche e abra o navegador.', 'p'); $('#btns').after(d);
}

// ---------- entrada ----------
const keys = new Set(), press = {};
const input = { arco: false, ax: 0, ay: 0, dir: 0, mag: 1, moving: false, sprint: false, block: false, sx: 0, sy: 0, cx: 0, cy: 0, cs: false, lento: false, take(k) { if (press[k] > 0) { press[k] = 0; return true; } return false; } };
const hit = (k) => { press[k] = 0.42; }, gastar = (dt) => { for (const k in press) press[k] -= dt; }; // o toque vale 0,42 s de jogo, não de relógio: uma travada não engole o comando
const cam = { yaw: 0, pitch: 0.2, dist: 5.6, d: 5.6, at: new THREE.Vector3(), shake: 0, fov: 58 };
const look = (dx, dy, k = 0.0024) => { cam.yaw -= dx * k; cam.pitch = clamp(cam.pitch + dy * k, -0.5, 1.25); if (dx || dy) cam.mexeu = G.time; };
let free = false, edge = 0; // free: o navegador negou prender o cursor
addEventListener('keydown', (e) => {
  if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) { if (e.code === 'Escape') e.target.blur(); return; }
  if (G.mode === 'play' && ['Space', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code);
  if (PAINEIS.includes(G.mode)) { if (['Escape', 'KeyE', 'KeyM', 'KeyP', 'KeyC', 'KeyI', 'KeyT', 'KeyB'].includes(e.code)) { e.preventDefault(); G.mundo.fechar(); } return; } if (e.code === 'KeyF') input.arco = true; if (e.code === 'KeyM') hit('mapa'); if (e.code === 'KeyC') hit('bando'); if (e.code === 'KeyT') { e.preventDefault(); hit('amigos'); } if (e.code === 'KeyH') hit('cavalo'); if (e.code === 'KeyI') hit('mochila'); { const d = /^(?:Digit|Numpad)([1-5])$/.exec(e.code); if (d) hit('op' + d[1]); }
  if (e.code === 'F3') { e.preventDefault(); verFps(); } if (e.code === 'Space') hit('jump'); if (e.code === 'KeyQ') hit('dodge'); if (e.code === 'KeyX' && G.mode === 'play') { input.lento = !input.lento; hud.nota(input.lento ? 'Andando devagar' : 'Passo normal', true); } if (e.code === 'KeyE') hit('use'); if (e.code === 'Tab') hit('trava'); if (e.code === 'KeyR') hit(G.construcao?.planta ? 'gira' : 'prov'); if (e.code === 'KeyB') hit('obra'); if (e.code === 'KeyJ') hit('attack'); if ((e.code === 'Escape' || e.code === 'KeyP') && G.mode === 'play') pause();
});
addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'KeyF') input.arco = false; }); addEventListener('blur', () => { keys.clear(); input.block = input.arco = false; });
const cv = $('#c'); addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('mousedown', (e) => { if (touch || G.mode !== 'play') return; if (e.button === 0) hit('attack'); if (e.button === 1) { e.preventDefault(); input.arco = true; } if (e.button === 2) input.block = true; if (!document.pointerLockElement && !free) lock(); });
addEventListener('mouseup', (e) => { if (e.button === 2) input.block = false; if (e.button === 1) input.arco = false; });
addEventListener('mousemove', (e) => { if (touch || G.mode !== 'play') return; if (document.pointerLockElement || free) look(clamp(e.movementX, -180, 180), clamp(e.movementY, -180, 180)); const f = e.clientX / innerWidth; edge = free ? (f > 0.93 ? 1 : f < 0.07 ? -1 : 0) : 0; });
addEventListener('wheel', (e) => { if (G.mode === 'play') cam.dist = clamp(cam.dist + Math.sign(e.deltaY) * 0.6, 3, 10); }, { passive: true });
function lock() { if (touch) return; if (G.controle?.ativo) { free = false; edge = 0; return; } const no = () => { free = true; }; try { const p = cv.requestPointerLock(); p?.then?.(() => { free = false; }, no); } catch { no(); } }
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.mode === 'play' && !free) pause(); });
document.addEventListener('pointerlockerror', () => { free = true; });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play') pause(); });
{ // toque
  const st = $('#stick'), nub = st.firstElementChild; let sid = null, lid = null, lx, ly;
  const solta = () => { sid = null; input.sx = input.sy = 0; nub.style.transform = ''; };
  const mv = (e) => { const r = st.getBoundingClientRect(); if (!r.width) return solta(); /* um painel escondeu a alavanca com o dedo nela */ let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } input.sx = x; input.sy = -y; nub.style.transform = `translate(${x * 40}px,${y * 40}px)`; };
  st.onpointerdown = (e) => { sid = e.pointerId; st.setPointerCapture(sid); mv(e); }; st.onpointermove = (e) => { if (e.pointerId === sid) mv(e); }; st.onpointerup = st.onpointercancel = solta;
  if (touch) { cv.onpointerdown = (e) => { lid = e.pointerId; lx = e.clientX; ly = e.clientY; }; cv.onpointermove = (e) => { if (e.pointerId !== lid) return; look(e.clientX - lx, e.clientY - ly, 0.006); lx = e.clientX; ly = e.clientY; }; cv.onpointerup = cv.onpointercancel = () => { lid = null; }; }
  for (const c of ['#touch', '#trato', '#planta']) $(c).addEventListener('touchstart', (e) => { if (e.target.closest('button')) e.preventDefault(); }, { passive: false }); // o toque que abre um painel não aperta o botão que surge embaixo do dedo
  const gaveta = (v = !body.classList.contains('menuaberto')) => { body.classList.toggle('menuaberto', v); $('#touch [data-k=mais]').setAttribute('aria-expanded', v); $('#touch [data-k=mais]').textContent = v ? 'Fechar' : 'Menu'; };
  document.querySelectorAll('#touch button').forEach((b) => { const k = b.dataset.k; const gira = k === 'arco' || k === 'block' || k === 'attack'; b.onpointerdown = (e) => { e.preventDefault(); if (gira) { b.setPointerCapture(e.pointerId); b.pid = e.pointerId; b.ux = e.clientX; b.uy = e.clientY; } if (k === 'block' || k === 'arco') input[k] = true; else if (k === 'mais') gaveta(); else { gaveta(false); if (k === 'pause') pause(); else hit(k); } }; if (gira) b.onpointermove = (e) => { if (e.pointerId !== b.pid) return; /* o dedo que ataca ou defende também gira a câmera */ look(e.clientX - b.ux, e.clientY - b.uy, k === 'arco' ? 0.004 : 0.006); b.ux = e.clientX; b.uy = e.clientY; }; b.onpointerup = b.onpointercancel = b.onpointerleave = () => { b.pid = null; if (k === 'block' || k === 'arco') input[k] = false; }; });
}
function readInput() {
  const k = (...c) => c.some((x) => keys.has(x)) ? 1 : 0; let x = k('KeyD') - k('KeyA') + input.sx + input.cx, y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + input.sy + input.cy; const m = Math.hypot(x, y);
  input.ax = clamp(x, -1, 1); input.ay = clamp(y, -1, 1); input.moving = m > 0.15; input.mag = clamp(m, 0.35, 1); if (input.moving) input.dir = cam.yaw + Math.PI - Math.atan2(x, y); if (input.lento && !k('ShiftLeft', 'ShiftRight')) input.mag = Math.min(input.mag, 0.42); input.sprint = !!k('ShiftLeft', 'ShiftRight') || input.cs || (touch && m > 0.96);
}

// ---------- interface ----------
const hud = {
  bars: {}, set(id, v) { v = clamp(v); if (Math.abs((this.bars[id] ?? -1) - v) < 0.002) return; this.bars[id] = v; $(id).querySelectorAll('i,b').forEach((n) => { n.style.transform = `scaleX(${v})`; }); },
  pulse(id) { const e = $('#' + id); e.classList.remove('pulse'); void e.offsetWidth; e.classList.add('pulse'); },
  hurt() { this.red = 1; G.controle?.treme(0.75); }, red: 0, list: [], tag: [],
  pop(p, t, c, h) { let n = this.list.find((q) => q.t >= 1); if (!n) { if (this.list.length > 16) return; n = { e: document.createElement('b') }; $('#pops').append(n.e); this.list.push(n); } n.t = 0; n.p = new THREE.Vector3(p.x + (Math.random() - 0.5) * 0.7, p.y + h * 0.9, p.z); n.e.textContent = t; n.e.className = c; },
  toast(a, b, s = 3.6) { a = G.controle?.texto(a) ?? a; b = G.controle?.texto(b) ?? b; const t = $('#toast'); t.children[0].textContent = a; t.children[1].textContent = b; t.classList.add('on'); clearTimeout(this.tt); this.tt = setTimeout(() => t.classList.remove('on'), s * 1000); },
  nota(t, bom) { t = G.controle?.texto(t) ?? t; const e = $('#nota'); e.textContent = t; e.className = bom ? 'on bom' : 'on'; clearTimeout(this.nt); this.nt = setTimeout(() => { e.className = ''; }, 4200); },
  legenda(n, t, s) { const e = $('#fala'); e.children[0].textContent = n; e.children[1].textContent = t; e.classList.add('on'); clearTimeout(this.lt); this.lt = setTimeout(() => e.classList.remove('on'), s * 1000 + 250); },
  trato(o) { const k = o ? o.nome + o.op + (o.est || '') + Math.sign(Math.round(o.rel / 20)) + (o.ex || '') + (o.conf ? Math.round(o.conf.v * 50) + o.conf.t : '') : ''; if (k === this.tk) return; this.tk = k; const e = $('#trato'); e.hidden = !o; body.classList.toggle('trato', !!o); if (!o) return; e.children[0].textContent = o.nome; e.children[1].textContent = o.est ? o.est : o.rel < -30 ? 'Hostil' : o.rel < -8 ? 'Desconfia de você' : o.rel > 25 ? 'Amigo' : 'Neutro'; [...e.querySelectorAll('p')].forEach((p, i) => { p.hidden = !o.op[i]; p.lastElementChild.textContent = o.op[i] || ''; }); const c = e.querySelector('.conf'); c.hidden = !o.conf; if (o.conf) { c.firstElementChild.textContent = o.conf.v >= 1 ? 'Confia em você' : 'Confiança'; c.querySelector('i').style.width = o.conf.v * 100 + '%'; c.lastElementChild.textContent = o.conf.t; } const x = e.querySelector('.ex'), t = (o.ex || []).join('|'); if (t !== this.exk) { this.exk = t; x.textContent = ''; (o.ex || []).forEach((s, i) => { const b = document.createElement('button'), k = document.createElement('kbd'); k.textContent = i + 1; b.dataset.o = i + 1; b.append(k, s); x.append(b); }); } },
  honra(v, d) { const e = $('#honra'); e.querySelector('i').style.left = (v + 100) / 2 + '%'; e.firstElementChild.textContent = d > 0 ? 'Honra aumentou' : 'Honra diminuiu'; e.classList.add('on'); clearTimeout(this.ht); this.ht = setTimeout(() => e.classList.remove('on'), 2600); },
  proj(v) { const q = v.clone().project(camera); return q.z < 1 ? [(q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * innerHeight] : null; },
  goal(a, b) { if (a !== this.ga) $('#g1').textContent = this.ga = a; if (b !== this.gb) $('#g2').textContent = this.gb = b; },
  update(dt) {
    const p = G.pl; this.set('#hp', p.hp / p.maxHp); this.set('#st', p.st / p.maxSt); this.red = Math.max(0, this.red - dt * 1.8); $('#red').style.opacity = Math.max(this.red * 0.8, p.hp < 30 && !p.dead ? 0.35 + Math.sin(G.time * 5) * 0.12 : 0);
    for (const n of this.list) if (n.t < 1) { n.t += dt * 1.25; n.p.y += dt * 1.1; const s = this.proj(n.p); n.e.style.opacity = s ? Math.min(1, (1 - n.t) * 2.5) : 0; if (s) n.e.style.transform = `translate(${s[0]}px,${s[1]}px) translate(-50%,-50%) scale(${1 + Math.max(0, 0.15 - n.t) * 4})`; }
    let i = 0; const v = new THREE.Vector3();
    for (const e of [...G.enemies, ...(G.fauna?.hostis() || [])]) if (e.alive && !e.K?.chefe && e.hp < e.max && e.dist < 22 && i < 6) { const s = this.proj(v.set(e.pos.x, e.pos.y + e.tall + 0.25, e.pos.z)); if (!s) continue; const t = this.tag[i] ||= (() => { const u = document.createElement('u'); u.innerHTML = '<i></i>'; $('#pops').append(u); return u; })(); t.style.opacity = 1; t.style.transform = `translate(${s[0] - 32}px,${s[1]}px)`; t.firstChild.style.transform = `scaleX(${e.hp / e.max})`; i++; }
    for (; i < this.tag.length; i++) this.tag[i].style.opacity = 0;
    this.compass(); body.classList.toggle('escolhe', !!G.vila?.papo?.n?.escolhas); if (touch) this.toque();
  },
  toque() { // mostra só os botões que servem agora
    const p = G.pl, bordo = !!G.frota?.bordo, nada = p.state === 'nada', monta = p.state === 'monta', q = [bordo, nada, !$('#ask').hidden || !!this.tk, !(G.save.flechas > 0), monta, monta || (G.montaria?.ativo >= 0 && p.state === 'move' && !G.alem && !G.mundo?.noMar())], k = q.join(); if (k === this.tq) return; this.tq = k; ['bordo', 'nada', 'acao', 'semarco', 'monta', 'temcavalo'].forEach((c, i) => body.classList.toggle(c, q[i])); $('#touch [data-k=attack]').textContent = bordo ? 'Disparar' : nada ? 'Faca' : 'Atacar'; $('#touch [data-k=use]').textContent = bordo ? 'Agir' : 'Usar'; $('#touch [data-k=cavalo]').textContent = monta ? 'Descer' : 'Cavalo';
  },
  compass() {
    const c = $('#compass'); if (!this.marks) { this.marks = [['N', Math.PI], ['L', Math.PI / 2], ['S', 0], ['O', -Math.PI / 2]].map(([t, a]) => { const e = document.createElement('span'); e.textContent = t; c.append(e); return { e, a }; }); for (let i = 0; i < 4; i++) { const e = document.createElement('span'); e.className = 'mk'; e.style.clipPath = 'polygon(50% 0,100% 50%,50% 100%,0 50%)'; c.append(e); this.marks.push({ e, q: i < 3 ? SITES.pyres[i] : SITES.barrow, i }); } { const e = document.createElement('span'); e.className = 'mk missao'; c.append(e); this.marks.push({ e, q: { x: 0, z: 0 }, ms: 1 }); } for (const r of G.reinos || []) { const e = document.createElement('span'); e.className = 'rn'; e.textContent = r.nome; c.append(e); this.marks.push({ e, q: r.porto.fim, r }); } this.cw = c.clientWidth; }
    const f = cam.yaw + Math.PI, w = this.cw || 400;
    for (const m of this.marks) if (m.r) { const d = Math.hypot(m.q.x - G.pl.pos.x, m.q.z - G.pl.pos.z); let a = f - Math.atan2(m.q.x - G.pl.pos.x, m.q.z - G.pl.pos.z); m.d = d; m.a2 = Math.atan2(Math.sin(a), Math.cos(a)); } // nomes que se cruzam: fica o mais perto
    for (const m of this.marks) { const mar = G.mundo?.noMar(), casa = G.mundo?.casa === 'hrafnvik' && !mar; const ds = m.ms && (G.cerco?.destino() || G.lacos?.destino() || G.lendas?.destino() || G.bandidos?.destino() || G.historia?.destino() || G.chefes?.destino()); if (ds) m.q = ds; const show = m.ms ? !!ds : G.alem && (m.r || m.q) ? false : m.r ? mar && m.d > 40 && !this.marks.some((o) => o.r && o !== m && o.d > 40 && o.d < m.d && Math.abs(o.a2 - m.a2) * w * 0.4 < 74) : !m.q || casa && (m.i < 3 ? !G.world.pyres[m.i].lit : lit() === 3 && !G.save.won); const a = m.q ? Math.atan2(m.q.x - G.pl.pos.x, m.q.z - G.pl.pos.z) : m.a; let d = f - a; d = Math.atan2(Math.sin(d), Math.cos(d)); m.e.style.opacity = show && Math.abs(d) < 1.3 ? 1 : 0; m.e.style.transform = `translateX(${w / 2 + d * w * 0.4 - 6}px)${m.r ? ' translateX(calc(-50% + 6px))' : ''}`; }
  },
};

// ---------- estado do jogo ----------
const blank = () => ({ lit: [], won: false, kills: 0, time: 0, honra: 0, mem: {} });
const G = window.saga = { touch, balistica: mirar, travar: () => lock(), mode: 'load', time: 0, input, cam, hud, apertar: (k) => hit(k), scene, enemies: [], slow: 0, stop: 0, sprinting: false, audio: new Sound(), save: blank(), shake(k) { G.controle?.treme(k); cam.shake = Math.max(cam.shake, k); } };
const lit = () => G.save.lit.length; let tod = 0, mead = [], fires = [];
const gravar = () => { G.guarda?.anotar(); const ok = store.set(G.contas?.chaveSave || 'save', G.save); if (!ok && G.began && !G.semDisco) { G.semDisco = true; hud.toast('A saga não está sendo guardada', 'Este navegador está sem espaço ou em modo privado', 8); } return ok; }, keep = () => { const ok = gravar(); G.contas?.guardou(); return ok; };
const BLESS = [
  ['Bênção de Freyja', 'Vida máxima aumentada', (p) => { p.maxHp += 30; }],
  ['Bênção de Thor', 'Seu machado bate mais forte', (p) => { p.dmg += 8; }],
  ['Bênção de Odin', 'Fôlego máximo aumentado', (p) => { p.maxSt += 35; }],
];
const CAMPS = [[['minion', 3, 3], ['minion', -4, 1], ['minion', 1, -5]], [['minion', -4, 3], ['warrior', 3, -3], ['minion', 4, 4]], [['minion', 5, 2], ['warrior', -4, -3], ['minion', -3, 5], ['minion', 1, -6]]];
const ROAD = [[-58, 84], [52, 74], [7, 38], [-56, -8], [28, -72]];
function spawnAll() {
  G.juntos?.limpar();
  G.enemies.forEach((e) => { scene.remove(e.o); e.o.userData.personagem?.descartar(); }); G.enemies = [];
  CAMPS.forEach((c, i) => { if (!G.save.lit.includes(i)) c.forEach(([k, x, z], n) => { const g = `p${i}_${n + 1}`, e = new Draugr(fora(G, k, g), G, k, SITES.pyres[i].x + x, SITES.pyres[i].z + z, 'p' + i, false); e.gid = g; G.enemies.push(e); }); }); // gid: mesmo nome e mesma pessoa no jogo de todo mundo
  if (!G.save.won) ROAD.forEach(([x, z], i) => { const k = i > 2 ? 'warrior' : 'minion', e = new Draugr(fora(G, k, 'r' + i), G, k, x, z, 'r' + i, i % 2 === 1); e.gid = 'r' + i; G.enemies.push(e); });
  G.boss = null; $('#boss').classList.remove('on');
}
// o dia corre em todos os reinos; só a noite do Jarl, em Hrafnvik, não passa enquanto ele vive
const noiteDoJarl = () => lit() === 3 && !G.save.won && (!G.mundo || (G.mundo.casa === 'hrafnvik' && !G.mundo.noMar())), ceu = () => (noiteDoJarl() ? 3 : 1.5 - 1.5 * Math.cos((G.save.time || 0) / 700 * 6.283));
function applySave() {
  const p = G.pl; Object.assign(p, { maxHp: p.base.hp, maxSt: p.base.st, dmg: p.base.dmg }); G.save.lit.forEach((_, n) => BLESS[n][2](p)); p.hp = p.maxHp; p.st = p.maxSt;
  G.world.pyres.forEach((f) => { f.lit = G.save.lit.includes(f.index); }); tod = ceu(); spawnAll(); mead.forEach((m) => scene.remove(m.o)); mead = [];
  const last = G.save.lit.at(-1); if (last === undefined) { p.place(START.x, START.z); cam.yaw = 0; } else if (lit() === 3 && !G.save.won) p.place(29, -77); else { const s = SITES.pyres[last]; p.place(s.x, s.z + 4); }
  p.yaw = cam.yaw + Math.PI; cam.at.copy(p.pos).y += 1.6; G.mundo?.aplicar();
}
G.onKill = (e) => {
  if (e.K.vivo && !e.K.mata) { G.mundo.abateu(e); return; } if (e.camp === 'cerco') G.cerco.caiu(e); if (e.porGuarda) return; if (e.saque) { G.mundo.bolsa.ouro += e.saque; hud.nota(`Você recuperou ${e.saque} de ouro`, true); e.saque = 0; }
  G.save.kills++; { const B = G.mundo.bolsa, o = e.kind === 'jarl' ? 150 : 3 + ((Math.random() * 5) | 0) + (e.kind === 'warrior' ? 9 : 0); B.ouro += o; B.feitos.mortos++; G.audio.moeda(); hud.pop({ x: e.pos.x, y: e.pos.y + 0.5, z: e.pos.z }, `+${o} ouro`, 'big', 2.2); G.lacos.feito('mortos'); } if (G.vila && G.save.kills % 3 === 0) G.vila.honra(1); if (e.kind === 'jarl' && !(e.reflexo && lit() < 3)) return win();
  if (Math.random() < 0.55 || G.pl.hp < 45) { const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), new THREE.MeshStandardMaterial({ color: '#e2a93b', emissive: '#ff9a1a', emissiveIntensity: 2.2 })); o.position.copy(e.pos); scene.add(o); mead.push({ o, y: e.pos.y, t: 0 }); }
  if (e.camp[0] === 'p' && !left(e.camp)) hud.toast('Clareira limpa', 'Acenda a fogueira rúnica');
};
const left = (c) => G.enemies.filter((e) => e.camp === c && e.alive).length;
G.onDeath = () => { if (G.mortos) G.mortos.lugarDaQueda = G.mundo.noMar() || G.alem ? null : { x: G.pl.pos.x, z: G.pl.pos.z, yaw: G.pl.yaw, r: G.mundo.casa }; if (G.mundo?.noMar()) { const c = G.pl.causa; G.pl.causa = null; if (G.pl.molhado) return G.mundo.derrota(...({ tubarao: ['O tubarão venceu', 'O mar ficou com metade do que você tinha', 'nos dentes de um tubarão'], orca: ['As orcas venceram', 'O mar ficou com metade do que você tinha', 'lutando com orcas'], morsa: ['A morsa venceu', 'O mar ficou com metade do que você tinha', 'no gelo, contra uma morsa'] }[c] || ['O mar levou você', 'E ficou com metade do que você tinha', 'no fundo do mar'])); return G.mundo.derrota('Você tombou no convés', 'Os piratas levaram metade do que você tinha', 'num convés pirata'); } const L = G.lendas, perdas = G.arsenal.perder(0.5), hist = L.temHistoria(), q = G.enemies.filter((e) => e.alive && e.dist < 9).sort((a, b) => a.dist - b.dist)[0], saga = G.save, causa = q?.kind === 'jarl' ? 'diante do Jarl Hrafnar' : q?.K.vivo ? 'com a espada na mão' : q ? 'cercado por bandidos' : 'longe de casa'; G.audio.horn(); hud.toast('Você tombou', G.arsenal.contar(perdas), 3.4); if (hist) $('#breu').classList.add('on'); setTimeout(() => { if (G.save !== saga || G.mode === 'load') return $('#breu').classList.remove('on'); if (hist) { G.valhalla.entrar(causa); return; } G.renascer(); if (G.mode === 'over') G.mode = 'play'; }, 3800); };
G.amanhecer = (h = 0) => { if (!noiteDoJarl()) tod = h; };
G.renascer = () => { G.casas?.desligar(); const t = tod; applySave(); tod = t; };
G.jarlRage = (j) => { G.audio.roar(); G.shake(0.8); hud.toast('O Jarl chama os matadores', '', 2.2); for (const s of [-1, 1]) { const g = 'b' + (G.nGid = (G.nGid || 0) % 900 + 1), e = new Draugr(fora(G, 'minion', g), G, 'minion', j.pos.x + s * 5, j.pos.z + 3, 'boss', true); e.gid = g; G.enemies.push(e); e.rise(); } };
G.trocarRostos = async () => { for (const e of [...G.enemies]) { await folga(); const i = G.enemies.indexOf(e); if (i < 0 || !e.K.mata || e.K.chefe || e.reflexo || !e.alive || !e.gid || !['idle', 'buried'].includes(e.state) || !/^[pr]\d/.test(e.gid)) continue; const n = new Draugr(fora(G, e.kind, e.gid), G, e.kind, e.home.x, e.home.z, e.camp, e.state === 'buried'); n.gid = e.gid; scene.remove(e.o); e.o.userData.personagem?.descartar(); e.gone = true; e.mats.forEach((m) => m.dispose()); G.enemies[i] = n; } }; // quando todos os personagens terminam de chegar, cada bandido ganha o seu próprio rosto
function win() { G.save.won = true; G.lacos.comemorar('jarl', 'hrafnvik'); G.lendas.pesou('jarl'); G.arsenal.achou('gram', 'Estava no covil do Jarl'); keep(); G.pl.hp = G.pl.maxHp; G.slow = 1.2; G.audio.horn(); $('#boss').classList.remove('on'); G.enemies.forEach((e) => { if (e.alive && e.camp === 'boss') e.die(); }); setTimeout(() => { G.pl.state = 'cheer'; G.pl.t = 0; G.pl.an.play('Cheer', { once: true }); hud.toast('A ilha é sua', `${G.save.kills} bandidos abatidos em ${Math.max(1, Math.round(G.save.time / 60))} min`, 8); }, 1800); }
function light(f) {
  const p = G.pl; p.state = 'use'; p.t = 0; p.v.set(0, 0, 0); p.yaw = Math.atan2(f.x - p.pos.x, f.z - p.pos.z); p.an.play('Interact', { once: true, speed: 1.2 });
  setTimeout(() => { if (f.lit) return; f.lit = true; const b = BLESS[lit()]; G.save.lit.push(f.index); G.vila?.honra(8); b[2](p); p.hp = p.maxHp; keep(); G.fx.burst(f.x, f.y, f.z); G.audio.ignite(); G.shake(0.5); hud.toast(b[0], b[1]); }, 550);
}
function quest(dt) {
  const p = G.pl; let ask = '', tecla = false;
  if (!p.dead && !G.historia?.perto()) for (const f of G.world.pyres) if (!f.lit && Math.hypot(f.x - p.pos.x, f.z - p.pos.z) < 3.6) { const n = left('p' + f.index); if (n) ask = `Ainda há ${n} bandidos por perto`; else { ask = 'Acender a fogueira rúnica'; if (p.state === 'move' && input.take('use')) light(f); } }
  const q = !ask && G.mundo?.asks(); if (q) { ask = q.t; tecla = true; if (q.f && input.take('use')) q.f(); }
  $('#ask').hidden = !ask; if (ask) $('#ask span').textContent = ask; $('#ask kbd').hidden = !(tecla || ask.startsWith('Acender'));
  const W = SITES.barrow, dB = Math.hypot(W.x - p.pos.x, W.z - p.pos.z);
  if (lit() === 3 && !G.save.won && !G.boss && dB < 13 && !p.dead) { G.boss = new Draugr(G.models, G, 'jarl', W.x, W.z - 3, 'boss', true); G.boss.gid = 'b0'; G.enemies.push(G.boss); G.boss.rise(); G.audio.roar(); G.shake(1); $('#boss').classList.add('on'); }
  if (G.boss) hud.set('#boss', G.boss.hp / G.boss.max);
  const near = G.world.pyres.filter((f) => !f.lit).map((f) => Math.round(Math.hypot(f.x - p.pos.x, f.z - p.pos.z))).sort((a, b) => a - b)[0];
  const mt = G.mundo?.meta(); if (mt) hud.goal(...mt); else if (G.save.won) hud.goal('O Jarl caiu', 'Explore a ilha à vontade'); else if (G.boss?.kind === 'jarl') hud.goal('Derrote o Jarl', ''); else if (lit() === 3) hud.goal('Suba até o covil do Jarl', `ao norte, ${Math.round(dB)} m`); else hud.goal('Acenda as fogueiras rúnicas', `${lit()} de 3 acesas, a mais próxima a ${near} m`);
  $('#kills').textContent = G.save.kills > 1 ? `${G.save.kills} bandidos abatidos` : G.save.kills ? '1 bandido abatido' : '';
  mead = mead.filter((m) => { m.t += dt; const d = m.o.position.distanceTo(p.pos); m.o.rotation.y += dt * 2; if (d < 3.2) m.o.position.lerp(new THREE.Vector3(p.pos.x, p.pos.y + 1, p.pos.z), 1 - Math.exp(-dt * 7)); else m.o.position.y = m.y + 0.6 + Math.sin(m.t * 2.5) * 0.12; if (d < 1.3 && !p.dead) { p.hp = Math.min(p.maxHp, p.hp + 24); G.fx.heal(p.pos.x, p.pos.y, p.pos.z); G.audio.drink(); hud.pop(p.pos, '+24', 'big', 2.2); scene.remove(m.o); return false; } if (m.t > 50) { scene.remove(m.o); return false; } return true; });
}

// ---------- menus ----------
function pause() { if (G.mode !== 'play') return; G.mode = 'pause'; keys.clear(); input.block = false; keep(); G.contas.nuvem.agora(); G.contas.mostrarQuem(); $('#mt').textContent = 'Pausa'; $('#mp').textContent = G.semDisco ? 'Este navegador não deixa guardar a saga: ela se perde ao fechar.' : 'Sua saga está guardada. Pode fechar o jogo e voltar quando quiser.'; $('#go').textContent = 'Continuar'; $('#fresh').hidden = false; $('#menu').hidden = false; body.classList.remove('play'); document.exitPointerLock?.(); }
function play() { G.audio.start(); G.mode = 'play'; $('#menu').hidden = $('#conta').hidden = true; body.classList.add('play'); $('#go').blur(); lock(); fps.n = fps.t = 0; if (!G.began) { G.began = true; if (!lit() && G.save.time > 90) hud.toast('Hrafnvik', 'Siga o caminho até a vila'); } }
function trocarSaga(s) { // usada por contas e por Nova saga
  G.valhalla?.desligar(); G.casas?.recomecar(); $('#breu').classList.remove('on'); G.save = { ...blank(), ...(s && Array.isArray(s.lit) ? s : {}) }; if (!G.mundo?.pronto) return; G.mundo.caindo = false; G.mundo.casa = 'hrafnvik'; G.vila?.perdoar(); for (const v of Object.values(G.mundo?.povos || {})) v.npcs.forEach((n) => Object.assign(n, { mem: [0, 0, 0], favor: null, favorT: 0, mimoT: 0, escolhas: null, sumidoAte: 0, ...(s ? { mem: G.save.mem?.[n.chave || n.id] || [0, 0, 0] } : {}) })); G.guarda.abrir(applySave, blank); G.guarda.voltar(); G.began = false; botoes();
}
function verFps(v = $('#perf').hidden) { $('#perf').hidden = !v; $('#fps').setAttribute('aria-pressed', !!v); store.set('fps', v ? 1 : 0); }
function botoes() { clearTimeout(certeza); certeza = 0; $('#fresh').textContent = 'Nova saga'; const t = temSaga(G.save); $('#go').textContent = t ? 'Continuar a saga' : 'Jogar agora'; $('#fresh').hidden = !t; }
$('#go').onclick = play; let certeza = 0; $('#fresh').onclick = () => { if (!certeza) { $('#fresh').textContent = 'Apagar a saga atual e recomeçar?'; certeza = setTimeout(() => { certeza = 0; $('#fresh').textContent = 'Nova saga'; }, 6000); return; } clearTimeout(certeza); certeza = 0; $('#fresh').textContent = 'Nova saga'; const salao = G.save.salao; trocarSaga(null); if (salao) G.save.salao = salao; keep(); play(); };
new Guarda(G, { gravar, keep, paineis: PAINEIS }); new Trava(G, touch); new Controle(G, { pausar: pause, jogar: play, paineis: PAINEIS, touch });
document.querySelectorAll('[data-q]').forEach((b) => { b.onclick = () => setQ(b.dataset.q); }); $('#fps').onclick = () => verFps(); verFps(!!+store.get('fps')); $('#snd').onclick = (e) => e.target.setAttribute('aria-pressed', G.audio.toggle());
if (document.fullscreenEnabled) { const b = $('#cheia'); b.hidden = false; b.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })).catch(() => { b.hidden = true; }); document.addEventListener('fullscreenchange', () => { b.textContent = document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia'; }); }

// ---------- câmera ----------
const tmp = new THREE.Vector3(), aim = new THREE.Vector3();
function moveCamera(dt) {
  const p = G.pl.pos; camera.near = 0.12; const abre = U.uVao.value; U.uVao.value = 0;
  if ((G.mode === 'mochila' || G.mode === 'amigos') && !G.frota?.bordo && !G.juntos?.carona) { const y = G.pl.yaw + 0.35, l = innerWidth > innerHeight; camera.fov = 40; camera.updateProjectionMatrix(); const s = Math.sin(y), c = Math.cos(y), k = l ? 4.1 : 5.2, v = l ? -0.95 : 0; camera.position.set(p.x + s * k, p.y + 1.45, p.z + c * k); camera.lookAt(p.x + c * v, p.y + (l ? 0.98 : 0.35), p.z - s * v); return; }
  if (G.mode === 'title') { const a = Math.sin(G.time * 0.05) * 3.5, sh = G.world.ship.position; camera.position.set(sh.x + 9 + a, 2.3, sh.z + 13); camera.lookAt(sh.x - (innerWidth > innerHeight ? 5.5 : 0), 4.2, sh.z - 5); camera.fov = 52; camera.updateProjectionMatrix(); return; }
  cam.yaw -= edge * dt * 2.2; if (keys.has('ArrowLeft')) cam.yaw += dt * 2.2; if (keys.has('ArrowRight')) cam.yaw -= dt * 2.2;
  const nv = G.frota?.bordo || G.juntos?.carona?.nav, mira = G.pl.state === 'arco'; if (nv) { const q = Math.atan2(Math.sin(nv.yaw + Math.PI - cam.yaw), Math.cos(nv.yaw + Math.PI - cam.yaw)); if (G.time - (cam.mexeu || -9) > 1.8 && Math.abs(nv.v) > 1.5) { cam.yaw += q * (1 - Math.exp(-dt * 1.1)); cam.pitch += (0.2 - cam.pitch) * (1 - Math.exp(-dt * 0.8)); } }
  cam.nau = lerp(cam.nau || 0, nv ? 1 : 0, 1 - Math.exp(-dt * 2.5)); cam.mira = lerp(cam.mira || 0, mira ? 1 : 0, 1 - Math.exp(-dt * 8)); $('#mira').classList.toggle('on', mira); if (mira) $('#mira').style.setProperty('--p', (1 - G.pl.puxa) * 26 + 'px');
  const nf = G.vila?.papo?.n; let lado = (0.55 + (cam.papo || 0) * 0.42 + cam.mira * 0.28) * (1 - cam.nau); tmp.set(p.x, p.y + (G.pl.molhado ? 2.35 : 1.75), p.z); if (nv) tmp.set(nv.x + Math.sin(nv.yaw) * (nv.grande ? -2 : 0), (nv.y + nv.calado) * 0.35 + (nv.grande ? 3.1 : 1.5), nv.z + Math.cos(nv.yaw) * (nv.grande ? -2 : 0)); if (nf) tmp.lerp(aim.set(nf.x, nf.y + 1.62, nf.z), 0.45); if (nf && !nv && G.time - (cam.mexeu || -9) > 0.7) { const q = Math.atan2(p.x - nf.x, p.z - nf.z) - cam.yaw, e = Math.atan2(Math.sin(q), Math.cos(q)); if (Math.abs(e) > 0.5) cam.yaw += (e - Math.sign(e) * 0.45) * (1 - Math.exp(-dt * 4)); } /* quem chega por trás para falar aparece na tela */ cam.at.lerp(tmp, 1 - Math.exp(-dt * 14)); if (cam.at.distanceTo(tmp) > (nv ? 30 : 9)) cam.at.copy(tmp);
  const cp = Math.cos(cam.pitch), sx = Math.sin(cam.yaw), sz = Math.cos(cam.yaw), papo = !!G.vila?.papo; cam.papo = lerp(cam.papo || 0, papo ? 1 : 0, 1 - Math.exp(-dt * 3.2)); const want = lerp((G.casas?.ativo ? Math.min(cam.dist, G.casas.q?.tipo === 'salao' ? 5 : 3.1) : cam.dist) * (G.boss?.alive ? 1.3 : 1), Math.min(cam.dist, camera.aspect < 0.8 ? 4.4 : 2.5), cam.papo) * (1 - cam.mira * 0.55) + cam.nau * (nv?.grande === false ? 3 : 10.5) + (cam.sela = lerp(cam.sela || 0, G.pl.state === 'monta' ? 1 : 0, 1 - Math.exp(-dt * 3))) * (1.5 + (G.sprinting ? 0.7 : 0)); let d = want;
  let teto = 99; if (nv) { for (let i = 1; i <= 16; i++) { const k = want * i / 16; if (cam.at.y + Math.sin(cam.pitch) * k < -1) { d = Math.max(1.5, k - want / 16); break; } } } else { const q = recuar(cam.at, sx, sz, cp, Math.sin(cam.pitch), want, Math.min(lado, (cam.lado ?? 9) + dt * 2.2)); d = q.d; teto = q.teto; cam.lado = q.lado; lado = q.lado * (cam.mao = lerp(cam.mao ?? 1, q.mao, 1 - Math.exp(-dt * 8))); }
  if (!nv && G.pl.molhado) for (const s of G.frota?.todos || []) { // na água, o casco não pode tapar a visão: a câmera gira para o lado do mar
    if (!s.o.visible || Math.hypot(s.x - p.x, s.z - p.z) > s.C.L * s.k + 12) continue; let bate = 0; for (let i = 1; i <= 8 && !bate; i++) { const k = want * i / 8, l = s.local({ x: cam.at.x + sx * cp * k + sz * lado, z: cam.at.z + sz * cp * k - sx * lado }), u = l.z / s.C.L; if (Math.abs(u) < 1.02 && Math.abs(l.x) < s.C.larg(Math.min(1, Math.abs(u)) * Math.sign(u)) + 0.35 / s.k) bate = i; }
    if (!bate) continue; const l = s.local({ x: p.x, z: p.z }), fora = Math.abs(l.z) > s.C.L ? s.yaw + (l.z > 0 ? 0 : Math.PI) : s.yaw + (l.x < 0 ? -1 : 1) * Math.PI / 2, q = Math.atan2(Math.sin(fora - cam.yaw), Math.cos(fora - cam.yaw)); if (G.time - (cam.mexeu || -9) > 0.7) cam.yaw += q * (1 - Math.exp(-dt * 5)); d = Math.min(d, Math.max(1.5, want * (bate - 1) / 8)); break;
  }
  cam.d = lerp(cam.d, d, 1 - Math.exp(-dt * (d < cam.d ? 18 : 4))); camera.near = !nv && !G.casas?.ativo && cam.d > teto ? Math.max(0.12, Math.min(cam.d - teto + 0.28, cam.d - 0.37, 1.15)) : 0.12; // de costas para a parede: o que fica entre a câmera e o herói não é desenhado
  camera.position.set(cam.at.x + sx * cp * cam.d + sz * lado, cam.at.y + Math.sin(cam.pitch) * cam.d, cam.at.z + sz * cp * cam.d - sx * lado);
  camera.position.y = Math.max(camera.position.y, heightAt(camera.position.x, camera.position.z) + 0.35, soloAt(camera.position.x, camera.position.z) < 0.4 ? onda(camera.position.x, camera.position.z) + (nv ? 0.95 + U.uBravo.value * 0.7 : 0.6) : nv ? 1.1 : 0.75);
  if (G.casas?.ativo) G.casas.camera(camera.position); else if (!nv && !G.valhalla?.ativo) U.uVao.value = lerp(abre, Math.max(vao(camera.position), camera.near > 0.5 ? 0.5 : 0), 1 - Math.exp(-dt * 9)); // o que tapa o herói se abre
  { const c = camera.position, dc = Math.hypot(c.x - p.x, c.y - p.y - 1.6, c.z - p.z), cola = !nv && !G.pl.dead && ((cam.papo > 0.3 && dc < 1.45) || (!!G.casas?.ativo && dc < 0.85)); if (cola !== !!cam.cola) { cam.cola = cola; G.pl.o.visible = !cola; } } // conversa em lugar apertado: a nuca do herói não tapa quem fala
  aim.set(cam.at.x + sz * lado - sx * cp * 4, cam.at.y - Math.sin(cam.pitch) * 4, cam.at.z - sx * lado - sz * cp * 4); camera.lookAt(aim); if (nv && U.uBravo.value > 0.02) camera.rotateZ(-Math.cos(nv.yaw + Math.PI - cam.yaw) * nv.roll * 0.22 * U.uBravo.value); // no mar bravo o horizonte inclina com o navio
  cam.shake = Math.max(0, cam.shake - dt * 1.7); const s = cam.shake ** 2 * 0.11, t = G.time * 38; camera.rotation.x += Math.sin(t) * s; camera.rotation.y += Math.sin(t * 1.3 + 2) * s; camera.rotation.z += Math.sin(t * 0.9 + 4) * s * 0.7;
  const f = 60 + (G.sprinting ? 8 : 0) - cam.papo * 12 - cam.mira * 14 + cam.nau * (nv?.turbo ? 6 : 1); cam.fov = lerp(cam.fov, f, 1 - Math.exp(-dt * 5)); camera.fov = cam.fov; camera.updateProjectionMatrix();
}

// fumaça dos telhados e vapor do caldeirão
let fum = 0; function fumaca(dt) { fum += dt; if (fum < 0.13) return; fum = 0; const c = camera.position, r = (k) => (Math.random() - 0.5) * k; for (const f of G.world.fumos) { if (Math.random() > f.q || Math.hypot(f.x - c.x, f.z - c.z) > (f.longe || 130)) continue; G.fx.dull.add({ x: f.x + r(0.3), y: f.y, z: f.z + r(0.3), vx: (0.35 + r(0.2)) * (f.sobe || 1), vy: (0.75 + r(0.25)) * (f.sobe || 1), vz: 0.18 + r(0.2), life: f.v, s: f.s, grow: f.s * 4, c: f.cor || [0.42, 0.42, 0.44], c2: f.cor ? [0.3, 0.27, 0.27] : [0.5, 0.52, 0.56], a: f.a }); } }

// ---------- quadro ----------

const miudo = new Miudo(scene), monitor = new Monitor(renderer, $('#perf')); const fps = { n: 0, t: 0 }; let last = performance.now(), acc = 0;
G.step = (raw) => {
  G.controle?.quadro(raw);
  let dt = Math.min(raw, 0.05); const dtq = dt;
  if (G.mode === 'mochila' || G.mode === 'amigos') { G.pl.an.mx.update(raw); }
  if (!['pause', 'chegada'].includes(G.mode) && !PAINEIS.includes(G.mode)) {
    G.time += dt; if (G.stop > 0) { G.stop -= dt; dt *= 0.06; } else if (G.slow > 0) { G.slow -= dt; dt *= 0.35; }
    readInput(); G.trava.quadro(dt); if (G.mode === 'play') G.save.time += dt;
    const a0 = G.pl; G.pl.update(dt); G.enemies.forEach((e, i) => { try { e.update(dt, i); } catch (x) { if (G.guarda.tropecou(x, 'inimigo ' + e.kind) > 60) { e.alive = false; e.gone = true; scene.remove(e.o); } } }); G.enemies = G.enemies.filter((e) => !e.gone);
    G.mundo?.atualizar(dt, camera); if (G.mode === 'play') { quest(dt); G.vila?.focar($('#ask').hidden && !G.mundo?.noMar() && !['arco', 'monta'].includes(a0.state)); } G.hora = tod;
    const a = G.pl; G.fx.swing(a.axe, a.state === 'attack' && a.an.t > 0.2 && a.an.t < 0.62, dt);
    acc += dt; const px = G.mode === 'title' ? camera.position : a.pos; const nf = G.world.fires.filter((f) => f.lit).map((f) => [f, Math.hypot(f.x - px.x, f.z - px.z) * (f.vh && f.big ? 0.4 : 1)]).sort((m, n) => m[1] - n[1]);
    while (acc > 0.022) { acc -= 0.022; for (const [f, d] of nf.slice(0, 5)) if (d < 75 && !f.mudo) { const s = f.s || f.torch && 0.36 || (f.big ? 1.9 : 1); G.fx.flame(f.x, f.y, f.z, s); if (f.big) G.fx.flame(f.x, f.y + 0.3, f.z, s); } if (Math.random() < 0.16) G.fx.mote(a.pos, U.uNight.value > 0.6); }
    lamps.forEach((l, i) => { const f = nf[i]?.[0]; if (!f) { l.intensity = 0; return; } l.color.set(f.luz ? '#ffb469' : '#ff8a3a'); l.position.set(f.x, f.y + (f.torch ? 0.4 : f.big ? 2 : 1.2), f.z); l.intensity = (f.luz ?? (f.torch ? 9 : f.big ? 75 : 30)) * (1 + Math.sin(G.time * 11 + i * 3) * 0.1 + Math.sin(G.time * 23 + i) * 0.07); });
    fumaca(dt); if (G.world.mata.visible) G.world.gaivotas.quadro(G.time);
    G.fx.update(dt); if (G.mode === 'play') tod += clamp(ceu() - tod, -1, 1) * dt * (noiteDoJarl() ? 0.35 : 0.06);
    const pu = 0.65 + Math.sin(G.time * 1.6) * 0.3; G.world.pyres.forEach((f) => f.runes.forEach((m) => { if (f.lit) m.color.setRGB(2.4, 1, 0.25); else m.color.setRGB(0.3 * pu, 1.3 * pu, 2.2 * pu); })); const bk = lit() === 3 ? (G.save.won ? 0.2 : 1.5) : 0.12; G.world.barrow.forEach((m) => m.color.setRGB(2 * bk * pu, 0.35 * bk * pu, 0.2 * bk * pu));
    G.world.ship.rotation.x = 0.05 + Math.sin(G.time * 0.7) * 0.02;
    const fight = G.enemies.some((e) => e.alive && ['chase', 'attack', 'stun', 'rise', 'roar'].includes(e.state)) || G.fauna?.hostis().length > 0 || G.frota?.piratas.some((p) => !p.afundando && !p.fuga); const fv = G.vila?.fes?.musica && Math.hypot(G.vila.centro.x - a.pos.x, G.vila.centro.z - a.pos.z) < 60; if (G.mode === 'play') G.audio.music(!fight && fv ? 'festa' : G.boss?.alive ? 'boss' : fight ? 'war' : 'calm', clamp(1.15 - a.pos.y / 9));
    hud.update(dt);
  }
  gastar(dtq); avancar(); G.guarda.quadro(raw); G.guarda.tenta('rede', () => G.juntos?.quadro(Math.min(raw, 0.1))); setTime(tod, sun, hemi, scene); if (G.valhalla?.ativo) G.valhalla.luz(sun, hemi, scene); else if (G.casas?.ativo) G.casas.luz(sun, hemi, scene); else G.clima?.luz(sun, hemi, scene); moveCamera(raw); G.trava.desenhar(camera); G.world.quadro(camera.position); miudo.quadro(camera); U.uTime.value = G.time; U.uPlayer.value.copy(G.mode === 'title' ? camera.position : G.pl.pos);
  regiao(camera.position.x, camera.position.z); G.world.seguir(camera.position); G.world.sky.position.copy(camera.position); const c = G.mode === 'title' ? tmp.set(-8, 2, START.z) : G.pl.pos, g = 84 / sun.shadow.mapSize.x * 4; sun.target.position.set(Math.round(c.x / g) * g, Math.round(c.y / g) * g, Math.round(c.z / g) * g); sun.position.copy(sun.target.position).addScaledVector(U.uSun.value, 130);
  if (G.elenco) { G.elenco.sis.vies = monitor.nivel * Q[qn].vies; if (G.elenco.pop) G.elenco.pop.detalhados = Math.round(14 * monitor.nivel); G.elenco.quadro(['pause', 'chegada'].includes(G.mode) || PAINEIS.includes(G.mode) ? 0 : raw, camera, tod + (G.valhalla?.ativo ? 50 : 0), G.world.sky); }
  grade.uniforms.uLow.value = lerp(grade.uniforms.uLow.value, G.pl.dead ? 1 : 0, 0.04);
};
let escuro = 0, quadroN = 0; // a sombra é redesenhada quadro sim, quadro não: a 60 por segundo não se nota, e custa metade
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now; if (G.manual) return; if (FOLGA.ms < 12 && G.mode !== 'chegada') FOLGA.ms = G.mode === 'title' ? 10 : 5; monitor.inicio(); G.guarda.passo(G.step, raw); renderer.shadowMap.needsUpdate = (quadroN = quadroN + 1 & 1) === 0; escuro = G.mode === 'chegada' ? escuro + raw : 0; if (escuro < 0.7) composer.render(raw); /* tela toda preta: o tempo do desenho vai para trazer a vila */ monitor.fim(raw * 1000, () => { const s = G.elenco?.sis, t = $('#c'); return [['Placa de vídeo', placa.nome], ['Resolução', `${t.width} × ${t.height}`], ...(s?.vivos.size ? [['Personagens por nível', s.porNivel?.join(' / ')], ['NPCs em lote', G.elenco.pop?.nLote || 0]] : [])]; });
  if (G.mode === 'play') { fps.n++; fps.t += raw; if (ritmo.espera > 0) { ritmo.espera -= raw; fps.n = fps.t = 0; } else if (fps.t > 1.2) { ajustarRitmo(fps.n / fps.t, monitor.cpu); fps.n = fps.t = 0; } } else ritmo.espera = Math.max(ritmo.espera, 1.5);
}
G.render = () => { renderer.shadowMap.needsUpdate = true; composer.render(0.016); };
G.motor = { camera, renderer, composer, sun, ajustarRitmo, estado: () => ({ scale, teto, noPiso, poupa, q: qn }) };

async function boot(data) {
  try {
    const bar = $('#load i'); const pg = [0, 0], anda = () => { bar.style.width = 4 + pg[0] * 21 + Math.max(pg[1], (window.previa?.cenario?.() || 0) * 0.9) * 35 + '%'; }, chega = setInterval(anda, 300), cen = new Cenario(renderer); [G.models] = await Promise.all([loadModels((p) => { pg[0] = p; anda(); }), cen.carregar((p) => { pg[1] = p; anda(); })]); clearInterval(chega); await new Promise((r) => setTimeout(r, 30));
    G.cen = cen; G.world = buildWorld(scene, cen, Q[qn]); bar.style.width = '66%'; await new Promise((r) => setTimeout(r, 30)); erguer(G, cen); bar.style.width = '74%'; await new Promise((r) => setTimeout(r, 30));
    try { await prepararElenco(G, renderer, { ajustar: (m) => tune(m, 'gente', difuso), heightAt, slopeAt, collide, blocked, SITES }); } catch (e) { console.warn('Personagens importados indisponíveis; usando os modelos atuais.', e); G.elenco = null; }
    G.fx = new FX(scene); G.pl = new Player(G.models, G); scene.add(G.pl.o); const s = data?.save || G.contas.ler(); if (s && Array.isArray(s.lit)) G.save = { ...blank(), ...s };
    new Mundo(G, { touch, hud, keep, body }); try { await G.mundo.preparar(); } catch (e) { console.warn('Mundo:', e); throw e; } G.mundo.pronto = true; G.guarda.cercar({ frota: G.frota, fauna: G.fauna, oceano: G.oceano, pesca: G.pesca, montaria: G.montaria, campo: G.campo, bar: G.bar, flechas: G.flechas, clima: G.clima, lacos: G.lacos, lendas: G.lendas, rua: G.rua, lida: G.lida, rotina: G.rotina, historia: G.historia, chefes: G.chefes, mortos: G.mortos, portoes: G.portoes, noite: G.noite, cerco: G.cerco, bandidos: G.bandidos, comitivas: G.comitivas, construcao: G.construcao, casas: G.casas, valhalla: G.valhalla }); hud.marks?.forEach((m) => m.e.remove()); hud.marks = null;
    cobrir(scene); assentarMundo(G); const banho = iluminar(G); G.guarda.abrir(applySave, blank); G.guarda.voltar(); setQ(qn); avisarPlaca(); botoes(); G.contas.mostrarQuem();
    // o resto do mundo e os efeitos ficam prontos aqui, com a barra na tela, e não durante a partida
    const aviso = document.createElement('p'); aviso.id = 'preparo'; $('#load').after(aviso); const diz = (t, k) => { aviso.textContent = t; bar.style.width = 80 + k * 20 + '%'; }; G.mode = 'title'; G.step(0.016); diz('Acendendo as fogueiras…', 0); compilar(G); await new Promise((r) => setTimeout(r, 30)); diz('Reunindo o povo…', 0.1);
    let anda2 = 0.1; const passo = setInterval(() => { anda2 += (0.6 - anda2) * 0.06; diz('Reunindo o povo…', anda2); }, 250); const perto = new Promise((ok) => { G.mundo.aoPerto = ok; }); G.completando = G.mundo.completar().catch((e) => console.warn('Mundo:', e)); G.completando.then(banho); await Promise.race([perto, G.completando, new Promise((r) => setTimeout(r, 45000))]); clearInterval(passo);
    try { await aquecer(G, (k) => diz('Afiando os machados…', 0.6 + k * 0.4)); } catch (e) { console.warn('Preparo:', e); } FOLGA.ms = 5; aviso.remove();
    window.abertura?.pronta(); $('#load').hidden = true; $('#btns').hidden = false; addEventListener('resize', () => { resize(); hud.cw = $('#compass').clientWidth; }); last = performance.now(); requestAnimationFrame(frame);
  } catch (e) { console.error(e); if (window.abertura) window.abertura.falhou(); else { $('#load').hidden = true; $('#mp').textContent = 'O jogo não conseguiu abrir. Confira se o navegador está atualizado e com a aceleração de vídeo (WebGL) ligada.'; } }
}
G.contas = new Contas(store, { trocar: (s) => trocarSaga(s), temporario: () => (G.mundo?.pronto ? G.save : null), jogando: () => !!G.began, avisar: () => { if (G.mode === 'play') hud.toast('Saga em dois aparelhos', 'Pause e abra a conta para escolher qual continua', 5); } }); G.contas.antes = () => { if (G.mundo?.pronto) keep(); };
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ save: G.save })); if (hot?.ready) hot.ready(boot); else boot(hot?.data);
