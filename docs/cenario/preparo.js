// Preparo antes de entrar: com a tela de carregamento aberta, a placa de vídeo já recebe os efeitos, as malhas e as texturas. Nada disso fica para o meio do jogo, onde viraria travada.
import * as THREE from 'three'; import { VOLUME, folga } from '../chars/fusao.js'; import { materialPelo } from '../mundo/pelo.js';
const pausa = (ms = 0) => new Promise((ok) => setTimeout(ok, ms));
export function compilar(G) { // pede todos os efeitos de uma vez; o navegador prepara vários ao mesmo tempo, sem parar a página
  const { renderer: R, camera, composer } = G.motor, antes = R.getRenderTarget(); R.setRenderTarget(composer.renderTarget1); let l; try { l = R.compile(G.scene, camera); } finally { R.setRenderTarget(antes); } return l;
}
export async function prontos(G, limite = 20000, aoAvancar) { // espera os programas ficarem prontos sem travar
  const P = G.motor.renderer.info.programs, t0 = performance.now(), paralelo = G.motor.renderer.extensions.has('KHR_parallel_shader_compile'); for (;;) { const falta = paralelo ? P.filter((p) => !p.isReady()).length : 0; aoAvancar?.(1 - falta / Math.max(1, P.length)); if (!falta || performance.now() - t0 > limite) return; await pausa(16); }
}
const MAPAS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap'];
export async function adiantar(G, objs) { // o que chega depois de a tela abrir: o efeito fica pronto e as texturas sobem uma a uma antes de aparecer
  const { renderer: R, camera, composer } = G.motor; await G.elenco?.sis?.mat.prontas(); const ps = new Set(), ts = new Set();
  for (const o of objs) { await folga(); const antes = R.getRenderTarget(); R.setRenderTarget(composer.renderTarget1); try { R.compile(o, camera, G.scene); } finally { R.setRenderTarget(antes); } o.traverse((x) => { for (const m of [x.material].flat()) if (m) { const p = R.properties.get(m).currentProgram; if (p) ps.add(p); for (const k of MAPAS) if (m[k]?.image) ts.add(m[k]); } }); }
  for (const t of ts) { await folga(); R.initTexture(t); } const t0 = performance.now(), par = R.extensions.has('KHR_parallel_shader_compile'); for (const p of ps) { while (par && !p.isReady() && performance.now() - t0 < 15000) await pausa(30); await folga(); p.getUniforms(); p.getAttributes(); }
}
export async function volumes(G) { // esfera de cada malha parada: medida aos poucos em segundo plano, e não no quadro em que uma ilha aparece pela primeira vez
  const L = new Set(); G.scene.traverse((o) => { const g = o.isMesh && !o.isSkinnedMesh && o.frustumCulled && o.geometry; if (g && !g.boundingSphere && g.attributes.position && Object.values(g.attributes).every((a) => (a.data || a).usage === THREE.StaticDrawUsage)) L.add(g); }); for (const g of L) { await folga(); if (!g.boundingSphere && g.attributes.position) g.computeBoundingSphere(); }
}
export function olhar(G, p, yaw, alt = 1.9, pitch = -0.05) { // um quadro de verdade, por trás da tela de carregamento
  const { camera, composer, sun } = G.motor, W = G.world; camera.position.set(p.x, p.y + alt, p.z); camera.rotation.set(pitch, yaw, 0, 'YXZ'); camera.updateMatrixWorld(); W.quadro(camera.position); W.seguir(camera.position); W.sky.position.copy(camera.position); sun.target.position.set(p.x, p.y, p.z); sun.position.copy(sun.target.position).add(new THREE.Vector3(40, 110, 60)); G.elenco?.quadro(0.016, camera, G.hora || 0.5, W.sky); G.motor.renderer.shadowMap.needsUpdate = true; composer.render(0.016);
}
function amostras(G) { // um grão de cada combinação que só aparece mais tarde: rostos de perto e peças juntas
  const { mat } = G.elenco.sis, g = new THREE.Group(), b = [new THREE.Bone()], esq = new THREE.Skeleton(b), feito = new Set(); const geo = (cor, morfa) => { const x = new THREE.PlaneGeometry(0.004, 0.004), n = 4; x.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(n * 4), 4)); x.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => +!(i % 4)), 4)); if (cor) x.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4).fill(1), 4)); if (morfa) { x.morphTargetsRelative = true; x.morphAttributes.position = [0, 1, 2, 3].map(() => new THREE.BufferAttribute(new Float32Array(n * 3), 3)); } return x; };
  const por = (m, cor, morfa) => { const k = [m.name.split('_')[1], m.side, cor, morfa, !!m.map, !!m.normalMap, !!m.roughnessMap, m.alphaTest].join(); if (feito.has(k)) return; feito.add(k); const o = new THREE.SkinnedMesh(geo(cor, morfa), m); o.bind(esq, new THREE.Matrix4()); o.boundingSphere = VOLUME; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; g.add(o); };
  for (const m of [...mat.cache.values()]) { if (!m.lib) continue; const t = m.lib[0].split('_')[0]; por(mat.branca(m, 'f'), true, false); if (/^(pele|olho|cilio|fio|fiocapa|pelo|metal)$/.test(t)) por(mat.variante(m, 'm'), m.vertexColors, true); } for (const [x, m] of [[G.montaria?.nivs?.[2], G.montaria?.pelo], ...Object.values(G.fauna?.modelos || {}).slice(0, 1).flatMap((q) => { const x = q.scene.getObjectByName('nivel2')?.geometry; return [[x, materialPelo()], [x, materialPelo({ casca: 0.5 })]]; })]) if (x && m) { const o = new THREE.SkinnedMesh(x, m); o.bind(esq, new THREE.Matrix4()); o.boundingSphere = VOLUME; o.scale.setScalar(0.001); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; g.add(o); } // bichos e cavalos
  g.add(b[0]); return g;
}
export async function aquecer(G, aoAvancar) {
  const f = G.elenco?.sis?.fusao, p = G.pl.pos.clone(), vistas = [0, 1.57, 3.14, 4.71]; const am = G.elenco?.sis ? amostras(G) : null; if (am) { am.position.copy(p).y += 0.5; G.scene.add(am); } compilar(G); await prontos(G, 20000, (k) => aoAvancar(k * 0.5)); const o = G.pl.o.visible;
  for (let i = 0; i < 4; i++) { olhar(G, p, vistas[i]); await G.elenco?.sis?.mat.prontas(); await pausa(); if (f) for (let k = 0; k < 14; k++) { f.quadro(16); if (![...G.elenco.sis.vivos].some((x) => x.sujo && x.visivel && x.raiz.parent)) break; await pausa(); } aoAvancar(0.5 + (i + 1) * 0.1); }
  compilar(G); await prontos(G, 6000); for (const y of vistas) { olhar(G, p, y); await pausa(); } G.pl.o.visible = o; if (am) { am.removeFromParent(); am.traverse((x) => { if (x.geometry?.type === 'PlaneGeometry') x.geometry.dispose(); }); } for (const x of [...G.motor.renderer.info.programs]) { await folga(); x.getUniforms(); x.getAttributes(); } // a primeira consulta de cada efeito também fica aqui
  const t = document.createElement('canvas').getContext('2d'); for (const w of [500, 700]) { t.font = `${w} 40px "Grenze Gotisch",Georgia,serif`; t.measureText('PROCURADO'); } // letra dos cartazes
  aoAvancar(1); if (G.elenco?.sis) G.elenco.sis.adiantar = (objs) => adiantar(G, objs); G.completando?.then(() => volumes(G));
}
