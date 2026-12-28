// Trabalho repetido por quadro que não muda o que se vê. Chamado uma vez, com o mundo montado (assentarMundo).
import * as THREE from 'three';
// O Three.js 0.180 pergunta por colorTexture, que não existe em BatchedMesh, e por isso refazia o programa de cada bloco de gente em todo quadro
if (!('colorTexture' in THREE.BatchedMesh.prototype)) Object.defineProperty(THREE.BatchedMesh.prototype, 'colorTexture', { get() { return this._colorsTexture; } });
const irmaos = new Map();
function irmao(m, uso) { // o mesmo material (tudo o que mudar no original vale aqui), mas com programa próprio na placa de vídeo
  const k = m.uuid + uso; let v = irmaos.get(k); if (v) return v; const n = new THREE.MeshBasicMaterial(); v = Object.create(m); Object.defineProperty(v, 'id', { value: n.id }); v.uuid = n.uuid; irmaos.set(k, v); return v;
}
export function separar(raiz) { // material usado ao mesmo tempo por peça única e por peça repetida (instâncias): cada uso com o seu, senão o programa é procurado de novo a cada troca
  const M = new Map(); raiz.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh || o.isBatchedMesh || !o.material || Array.isArray(o.material)) return; const u = o.isInstancedMesh ? (o.instanceColor ? 'ic' : 'i') : 'n', r = M.get(o.material) || M.set(o.material, {}).get(o.material); (r[u] ||= []).push(o); });
  let n = 0; for (const [m, r] of M) { const u = Object.keys(r).filter((k) => k !== 'n'); if (!r.n && u.length) u.pop(); for (const k of u) for (const o of r[k]) { o.material = irmao(m, k); n++; } } return n;
}
function dormir(g) { const f = g.updateMatrixWorld; g.updateMatrixWorld = function (forca) { if (this.visible || forca) f.call(this, forca); }; } // grupo escondido não refaz a posição de centenas de peças; ao aparecer, refaz antes do desenho
export function enxugar(G) {
  G.scene.updateMatrixWorld(true); for (const R of G.reinos) { dormir(R.grupo); R.grupo.traverse((o) => { if (o.fixo && o.isMesh && !o.children.length) { o.updateMatrix(); o.matrixAutoUpdate = false; } }); }
  for (const n of G.frota?.todos || []) if (n !== G.frota.navio && n !== G.frota.bote) dormir(n.o); separar(G.scene);
}
