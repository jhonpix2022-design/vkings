// O que não chega a três pontos na tela não vai para a placa de vídeo: pregos, cordas e ferragens de barcos e cabanas lá longe.
import * as THREE from 'three';
const FORA = 0.0015, VOLTA = 0.0019, c = new THREE.Vector3();
export class Miudo {
  constructor(scene) { this.scene = scene; this.fila = []; }
  ver(o) { // junta quem pode sumir; o que está escondido, é gente ou é lote fica de fora
    if (!o.visible || o.userData.personagem) return; if (o.isMesh && o.frustumCulled && !o.isInstancedMesh && !o.isSkinnedMesh && o.geometry.boundingSphere) this.fila.push(o); for (const f of o.children) this.ver(f);
  }
  quadro(cam) { // a lista é refeita aos poucos: um pedaço por quadro
    if (!this.fila.length) { this.ver(this.scene); if (!this.fila.length) return; } const z = Math.tan(cam.fov * Math.PI / 360) / 0.554, p = cam.position;
    for (let k = Math.min(160, this.fila.length); k > 0; k--) { const o = this.fila.pop(), s = o.geometry.boundingSphere, e = o.matrixWorld.elements, r = s.radius * Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10])), t = r / Math.max(0.1, c.copy(s.center).applyMatrix4(o.matrixWorld).distanceTo(p)) / z; if (o.miudo) { if (t > VOLTA) { o.miudo = false; o.layers.enable(0); } } else if (t < FORA) { o.miudo = true; o.layers.disable(0); } }
  }
}
