// Assenta o cenário parado: peças do mesmo material e da mesma região viram uma malha só. Desenho igual, com muito menos ordens para a placa de vídeo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const CELA = 30;
export function assentar(raiz, { serve = (m) => m.fixo, solto = new Set(), folga } = {}) { // raiz: o que some e aparece junto. solto: objetos que se mexem
  const grupos = new Map(), M = new THREE.Matrix4(), I = new THREE.Matrix4(), c = new THREE.Vector3(); raiz.updateWorldMatrix(true, true); I.copy(raiz.matrixWorld).invert(); const ver = (o) => { if (solto.has(o) || !o.visible) return; if (o.isMesh && serve(o) && !o.isSkinnedMesh && !o.isInstancedMesh && !o.children.length && !Array.isArray(o.material) && !o.customDepthMaterial) { const g = o.geometry; g.boundingSphere || g.computeBoundingSphere(); if (g.boundingSphere.radius < 26) { M.multiplyMatrices(I, o.matrixWorld); c.copy(g.boundingSphere.center).applyMatrix4(M); const k = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, Object.entries(g.attributes).map(([n, a]) => n + a.itemSize + a.array.constructor.name + a.normalized + !!a.isInterleavedBufferAttribute).sort().join(), M.determinant() < 0, Math.floor(c.x / CELA), Math.floor(c.z / CELA)].join('|'); (grupos.get(k) || grupos.set(k, []).get(k)).push([o, M.clone()]); } } for (const f of o.children) ver(f); };
  for (const f of raiz.children) ver(f); let n = 0; const vistas = new Set();
  for (const l of grupos.values()) { if (l.length < 2) continue; const g = mergeGeometries(l.map(([o, m]) => solta(o.geometry).applyMatrix4(m))); if (!g) continue; const m = new THREE.Mesh(g, l[0][0].material), a = l[0][0]; m.castShadow = a.castShadow; m.receiveShadow = a.receiveShadow; m.renderOrder = a.renderOrder; m.name = 'assentado'; m.matrixAutoUpdate = false; if (l[0][1].determinant() < 0) { const x = g.index?.array; if (x) for (let i = 0; i < x.length; i += 3) { const t = x[i]; x[i] = x[i + 2]; x[i + 2] = t; } } raiz.add(m); m.updateMatrixWorld(true); for (const [o] of l) { o.removeFromParent(); vistas.add(o.geometry); n++; } }
  return n;
}
function solta(g) { // cópia com atributos simples e sempre com índice
  const r = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) { if (a.isInterleavedBufferAttribute || (a.normalized && k !== 'color')) { const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j); r.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); } else r.setAttribute(k, a.clone()); }
  const n = g.attributes.position.count; r.setIndex(new THREE.BufferAttribute(g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: n }, (_, i) => i), 1)); return r;
}
export function assentarMundo(G) { // na tela de carregamento, com tudo já no lugar
  const { scene } = G, solto = new Set([G.world.ship, G.barBote].filter(Boolean)), conta = (o) => { let n = 0; o.traverse((x) => { if (x.fixo) n++; }); return n; }; let n = 0; const fora = new THREE.Group(); fora.name = 'assentado';
  for (const g of [...scene.children]) { if (solto.has(g) || !g.isGroup) continue; const t = conta(g); if (t < 2) continue; if (g.position.lengthSq() + Math.abs(g.rotation.y) > 0) continue; // só as raízes de região; objetos soltos na cena vão a seguir
    for (const f of [...g.children]) if (f.isGroup && !solto.has(f) && (f.regiao || conta(f) >= 9)) { n += assentar(f, { solto }); solto.add(f); } n += assentar(g, { solto }); solto.add(g); }
  const resto = scene.children.filter((g) => g.isGroup && !solto.has(g) && g.visible && conta(g)); scene.add(fora); for (const g of resto) fora.attach(g); n += assentar(fora, { solto }); return n;
}
