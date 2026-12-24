// Pós-processo de ambiente: sombra de contato (oclusão), feixes de sol e névoa baixa, tudo a partir da profundidade já desenhada.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const COM = `varying vec2 v;uniform highp sampler2D tD;uniform mat4 uInv,uProj;uniform vec2 uPx;uniform vec2 uNF;
float lin(float d){return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}
vec3 olho(vec2 u){float d=texture2D(tD,u).x;vec4 p=uInv*vec4(u*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}`;
export class Atmosfera extends Pass {
  constructor(camera, U) {
    super(); this.camera = camera; this.U = U; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); this.q = new FullScreenQuad(); this.w = this.h = 4; const u = this.u = { tD: { value: null }, uInv: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2() }, uSol: { value: new THREE.Vector3() } };
    this.m1 = new THREE.ShaderMaterial({ defines: { NA: 8, NF: 18 }, uniforms: u, depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: `${COM}uniform vec3 uSol;
      float ruido(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){vec2 v0=(floor(v/uPx)+.5)*uPx;float d0=texture2D(tD,v0).x;float ao=1.,z=600.;float r=ruido(floor(gl_FragCoord.xy));
        if(d0<.99999){vec3 p=olho(v0);z=-p.z;if(z<70.){vec3 a=olho(v0+vec2(uPx.x,0.))-p,b=p-olho(v0-vec2(uPx.x,0.)),c=olho(v0+vec2(0.,uPx.y))-p,e=p-olho(v0-vec2(0.,uPx.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
          float R=.85,s=0.;vec2 esc=vec2(uProj[0][0],uProj[1][1])*.5*R/z;esc=min(esc,vec2(.16));
          for(int i=0;i<NA;i++){float k=(float(i)+.35+r*.65)/float(NA),g=(float(i)+r)*2.39996;vec2 q=(floor((v0+vec2(cos(g),sin(g))*esc*k)/uPx)+.5)*uPx;vec3 w=olho(q)-p;float l=length(w);s+=max(0.,dot(n,w)/(l+1e-4)-.09-.0015*z)*smoothstep(R*2.2,R*.5,l);}
          ao=pow(clamp(1.-s*2.1/float(NA),0.,1.),1.35);ao=mix(ao,1.,smoothstep(40.,70.,z));}}
        float f=0.;if(uSol.z>0.){vec2 t=(uSol.xy-v)/float(NF)*.85,q=v+t*r;float w=1.,sw=0.;for(int i=0;i<NF;i++){if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)f+=step(.99999,texture2D(tD,q).x)*w;sw+=w;w*=.955;q+=t;}f/=sw;vec2 dd=(uSol.xy-v)*vec2(uPx.y/uPx.x,1.);f*=exp(-dot(dd,dd)*2.6)*uSol.z;}
        gl_FragColor=vec4(ao,f,z,1.);}` });
    this.m2 = new THREE.ShaderMaterial({ uniforms: { ...u, tA: { value: null }, tC: { value: null }, uMundo: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uHor: U.uHor, uSunCol: U.uSunCol, uSun: U.uSun, uNoite: U.uNight, uMeio: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: `${COM}uniform sampler2D tA,tC;uniform mat4 uMundo;uniform vec3 uCam,uHor,uSunCol,uSun;uniform vec2 uMeio;uniform float uNoite;
      void main(){vec4 c=texture2D(tC,v);float d=texture2D(tD,v).x;vec3 p=olho(v);float z=d<.99999?-p.z:600.;float ao=0.,f=0.,w=0.;
        for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec3 a=texture2D(tA,v+(vec2(x,y)+.5)*uMeio).xyz;float k=exp(-abs(a.z-z)*6./max(1.,z*.35))+1e-4;ao+=a.x*k;w+=k;f+=a.y;}ao/=w;f/=16.;
        float l=dot(c.rgb,vec3(.3,.59,.11));c.rgb*=mix(vec3(1.),mix(vec3(ao),pow(vec3(ao),vec3(.75,.95,1.1)),.6),mix(1.,.45,smoothstep(.5,1.6,l)));
        if(d<.99999){vec3 m=(uMundo*vec4(p,1.)).xyz;float dist=length(p),mist=(1.-exp(-max(0.,dist-14.)*.0075))*exp(-max(0.,m.y-1.5)*.11)*.34;float s=pow(max(0.,dot(normalize(m-uCam),uSun)),5.);c.rgb=mix(c.rgb,uHor*(.75+.15*uNoite)+uSunCol*s*.16,mist);}
        c.rgb+=uSunCol*vec3(1.,.86,.66)*f*mix(.34,.12,uNoite);gl_FragColor=c;}` });
  }
  qualidade(alta) { this.m1.defines.NA = alta ? 14 : 8; this.m1.defines.NF = alta ? 28 : 18; this.m1.needsUpdate = true; }
  setSize(w, h) { this.w = w; this.h = h; this.rt.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); }
  render(r, saida, entrada) {
    const c = this.camera, u = this.u, s = u.uSol.value; u.tD.value = entrada.depthTexture; u.uInv.value.copy(c.projectionMatrixInverse); u.uProj.value.copy(c.projectionMatrix); u.uPx.value.set(1 / this.w, 1 / this.h); u.uNF.value.set(c.near, c.far);
    const f = c.getWorldDirection(new THREE.Vector3()).dot(this.U.uSun.value); s.copy(this.U.uSun.value).multiplyScalar(500).add(c.position).project(c); s.x = s.x * 0.5 + 0.5; s.y = s.y * 0.5 + 0.5; s.z = f > 0 ? THREE.MathUtils.smoothstep(f, 0.25, 0.75) : 0;
    this.q.material = this.m1; r.setRenderTarget(this.rt); this.q.render(r); const m = this.m2.uniforms; m.tA.value = this.rt.texture; m.tC.value = entrada.texture; m.uMundo.value.copy(c.matrixWorld); m.uCam.value.copy(c.position); m.uMeio.value.set(1 / this.rt.width, 1 / this.rt.height); this.q.material = this.m2; r.setRenderTarget(this.renderToScreen ? null : saida); this.q.render(r);
  }
  dispose() { this.rt.dispose(); this.m1.dispose(); this.m2.dispose(); }
}
