// Marcas de bota na neve batida: pé esquerdo e direito alternados, no rumo de quem passou. Só em Vetrheim.
import * as THREE from 'three';
import { soloAt, blocked, U } from '../world.js';
const PASSO = 0.62, PI = Math.PI;
export function pegadas(R, vias) { // vias: listas de pontos [x, z]
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, L = []; // sorteio próprio: não mexe no do mapa
  const linha = (p, lado, volta) => { // uma pessoa andando pelo caminho
    const q = volta ? [...p].reverse() : p; let falta = r() * PASSO, pe = r() < 0.5 ? 1 : -1, t = r() * 9; for (let k = 1; k < q.length; k++) { const [ax, az] = q[k - 1], dx = q[k][0] - ax, dz = q[k][1] - az, c = Math.hypot(dx, dz); if (c < 1e-3) continue; const ux = dx / c, uz = dz / c, a = Math.atan2(ux, uz); let u = falta; for (; u < c; u += PASSO * (0.93 + 0.14 * r())) { t += 0.13; pe = -pe; const f = lado + Math.sin(t) * 0.16 + pe * 0.11, x = ax + ux * u + uz * f, z = az + uz * u - ux * f; if (soloAt(x, z) > 1.2 && !blocked(x, soloAt(x, z) + 0.6, z)) L.push([x, z, a + pe * 0.1 + (r() - 0.5) * 0.16, pe]); } falta = u - c; } };
  for (const p of vias) { linha(p, -0.42, false); linha(p, 0.4, true); if (r() < 0.6) linha(p, 0.02, r() < 0.5); }
  const g = new THREE.PlaneGeometry(0.2, 0.42).rotateX(-PI / 2), m = new THREE.ShaderMaterial({ uniforms: { uSun: U.uSun }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, toneMapped: false,
    vertexShader: 'uniform vec3 uSun;varying vec2 vP,vS;varying float vD;void main(){mat4 M=modelMatrix*instanceMatrix;vec4 w=M*vec4(position,1.);vP=uv*2.-1.;vS=vec2(dot(uSun,normalize(M[0].xyz)),-dot(uSun,normalize(M[2].xyz)));vec4 e=viewMatrix*w;vD=length(e.xyz);gl_Position=vD>36.?vec4(2.,2.,2.,1.):projectionMatrix*e;}',
    fragmentShader: `varying vec2 vP,vS;varying float vD;void main(){
      float a=length((vP-vec2(.05,.3))/vec2(.56,.5)),b=length((vP-vec2(-.03,-.52))/vec2(.44,.33)),h=clamp(.5+.5*(b-a)/.8,0.,1.),d=mix(b,a,h)-.8*h*(1.-h); // sola e salto, unidos pelo meio do pé
      float k=smoothstep(36.,17.,vD),fundo=smoothstep(1.2,.62,d),aro=smoothstep(.6,.95,d)*smoothstep(1.4,1.05,d);if(fundo+aro<.01)discard;
      float luz=dot(normalize(vP*vec2(.6,1.)+1e-4),vS);gl_FragColor=vec4(mix(vec3(1.),vec3(.62,.67,.76),fundo*k)*(1.-aro*luz*.26*k),1.);}` });
  const o = new THREE.InstancedMesh(g, m, L.length), M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(); let x0 = 0, z0 = 0;
  L.forEach(([x, z, a, pe], i) => { const y = soloAt(x, z), e = 0.3; Y.set(soloAt(x - e, z) - soloAt(x + e, z), 2 * e, soloAt(x, z - e) - soloAt(x, z + e)).normalize(); Z.set(-Math.sin(a), 0, -Math.cos(a)); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y); M.makeBasis(X.clone().multiplyScalar(pe), Y, Z).setPosition(x, y + 0.02, z); o.setMatrixAt(i, M); x0 += x; z0 += z; });
  m.side = THREE.DoubleSide; o.name = 'pegadas'; o.frustumCulled = false; o.renderOrder = -1; o.position.set(0, 0, 0); return o;
}
