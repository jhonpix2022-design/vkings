// Pós-processo de ambiente: sombra de contato (oclusão), feixes de sol, névoa baixa e reflexos na água e no chão molhado, tudo a partir da profundidade já desenhada.
import * as THREE from 'three';
import { MAPFN } from '../world.js'; import { BANHO } from './luzes.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const COM = `varying vec2 v;uniform highp sampler2D tD;uniform mat4 uInv,uProj;uniform vec2 uPx;uniform vec2 uNF;
float lin(float d){return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}
vec3 olho(vec2 u){float d=texture2D(tD,u).x;vec4 p=uInv*vec4(u*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}`;
export class Atmosfera extends Pass {
  constructor(camera, U) {
    super(); this.camera = camera; this.U = U; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); this.rs = this.rt.clone(); this.espelhos = true; this.q = new FullScreenQuad(); this.w = this.h = 4; const u = this.u = { tD: { value: null }, uInv: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() }, uNF: { value: new THREE.Vector2() }, uSol: { value: new THREE.Vector3() } };
    this.m1 = new THREE.ShaderMaterial({ defines: { NA: 8, NF: 18 }, uniforms: u, depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: `${COM}uniform vec3 uSol;
      float ruido(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){vec2 v0=(floor(v/uPx)+.5)*uPx;float d0=texture2D(tD,v0).x;float ao=1.,z=600.;float r=ruido(floor(gl_FragCoord.xy));
        if(d0<.99999){vec3 p=olho(v0);z=-p.z;if(z<70.){vec3 a=olho(v0+vec2(uPx.x,0.))-p,b=p-olho(v0-vec2(uPx.x,0.)),c=olho(v0+vec2(0.,uPx.y))-p,e=p-olho(v0-vec2(0.,uPx.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
          float R=.85,s=0.;vec2 esc=vec2(uProj[0][0],uProj[1][1])*.5*R/z;esc=min(esc,vec2(.16));
          for(int i=0;i<NA;i++){float k=(float(i)+.35+r*.65)/float(NA),g=(float(i)+r)*2.39996;vec2 q=(floor((v0+vec2(cos(g),sin(g))*esc*k)/uPx)+.5)*uPx;vec3 w=olho(q)-p;float l=length(w);s+=max(0.,dot(n,w)/(l+1e-4)-.09-.0015*z)*smoothstep(R*2.2,R*.5,l);}
          ao=pow(clamp(1.-s*2.1/float(NA),0.,1.),1.35);ao=mix(ao,1.,smoothstep(40.,70.,z));}}
        float f=0.;if(uSol.z>0.){vec2 t=(uSol.xy-v)/float(NF)*.85,q=v+t*r;float w=1.,sw=0.;for(int i=0;i<NF;i++){if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)f+=step(.99999,texture2D(tD,q).x)*w;sw+=w;w*=.955;q+=t;}f/=sw;vec2 dd=(uSol.xy-v)*vec2(uPx.y/uPx.x,1.);f*=exp(-dot(dd,dd)*2.6)*uSol.z;}
        gl_FragColor=vec4(ao,f,z,1.);}` });
    // reflexos: do ponto molhado, segue o raio refletido pela profundidade até encontrar casa, navio, árvore ou gente
    this.m3 = new THREE.ShaderMaterial({ defines: { NS: 18 }, uniforms: { ...u, tC: { value: null }, uMundo: { value: new THREE.Matrix4() }, uTime: U.uTime, uFogD: U.uFogD }, depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: `${COM}uniform sampler2D tC;uniform mat4 uMundo;uniform float uTime,uFogD;
      float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      vec3 rug(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f),du=6.*f*(1.-f);float a=h2(i),b=h2(i+vec2(1,0)),c=h2(i+vec2(0,1)),d=h2(i+vec2(1,1));return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y,du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx));}
      void main(){gl_FragColor=vec4(0.);float k=1.-texture2D(tC,v).a;if(k<.06)return;float d=texture2D(tD,v).x;if(d>.99999)return;vec3 p=olho(v),V=normalize(p),w=(uMundo*vec4(p,1.)).xyz;float dist=length(p);mat3 M=mat3(uMundo);vec3 nw;bool agua=k>.35&&w.y<1.8;
        if(agua){vec2 g=rug(w.xz*.55+uTime*vec2(.35,.22)).yz*.6+rug(w.xz*1.7-uTime*vec2(.5,.3)).yz*.55+rug(w.xz*.13+uTime*.1).yz*.35;vec2 q3=uPx*3.;vec3 a=olho(v+vec2(q3.x,0.))-p,b=p-olho(v-vec2(q3.x,0.)),c=olho(v+vec2(0.,q3.y))-p,e=p-olho(v-vec2(0.,q3.y));vec3 no=M*normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));if(no.y<.75)no=vec3(0.,1.,0.);nw=normalize(vec3(no.x/no.y*.85-g.x*.06,1.,no.z/no.y*.85-g.y*.06));}
        else{vec3 a=olho(v+vec2(uPx.x*2.,0.))-p,b=p-olho(v-vec2(uPx.x*2.,0.)),c=olho(v+vec2(0.,uPx.y*2.))-p,e=p-olho(v-vec2(0.,uPx.y*2.));nw=M*normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));if(nw.y<.9)return;nw=normalize(mix(nw,vec3(0.,1.,0.),.8));}
        vec3 Rw=reflect(M*V,nw);Rw.y=max(Rw.y,.015);vec3 R=normalize(Rw*M);float co=max(0.,dot(-(M*V),nw)),fr=agua?.14+.86*pow(1.-co,3.2):.24+.76*pow(1.-co,3.);if(fr*k<.012)return;
        float jt=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))),t=(.12+dist*.012)*(1.+jt*.5),ta=0.,ac=0.;vec2 q;
        for(int i=0;i<NS;i++){vec3 s=p+R*t;if(s.z>-uNF.x)break;vec4 c=uProj*vec4(s,1.);q=c.xy/c.w*.5+.5;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)break;float z=lin(texture2D(tD,q).x),df=-s.z-z;
          if(df>0.&&df<(t-ta)*1.6+.35){ac=1.;break;}ta=t;t=t*PASSO+.06;}
        if(ac<.5)return;float lo=ta,hi=t;for(int i=0;i<5;i++){float m=(lo+hi)*.5;vec3 s=p+R*m;vec4 c=uProj*vec4(s,1.);q=c.xy/c.w*.5+.5;if(-s.z>lin(texture2D(tD,q).x))hi=m;else lo=m;}
        vec4 cor=texture2D(tC,q);if(cor.a<.4||texture2D(tD,q).x>.99999)return;vec2 bo=smoothstep(vec2(0.),vec2(.09),q)*smoothstep(vec2(1.),vec2(.91),q);
        float a=fr*min(1.,k*1.15)*bo.x*bo.y*exp(-uFogD*uFogD*dist*dist*.55);gl_FragColor=vec4(min(cor.rgb,vec3(5.))*a,a);}` });
    this.m3.defines.PASSO = '1.42';
    this.m2 = new THREE.ShaderMaterial({ uniforms: { ...u, tS: { value: null }, uEsp: { value: 1 }, tA: { value: null }, tC: { value: null }, uMundo: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uHor: U.uHor, uSunCol: U.uSunCol, uSun: U.uSun, uNoite: U.uNight, uMeio: { value: new THREE.Vector2() }, uMap: U.uMap, uOrg: U.uOrg, uTime: U.uTime, uManha: U.uManha, uTempo: U.uTempo }, depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: `${COM}uniform sampler2D tA,tC,tS;uniform float uEsp;uniform mat4 uMundo;uniform vec3 uCam,uHor,uSunCol,uSun;uniform vec2 uMeio;uniform float uNoite,uTime,uManha,uTempo;${MAPFN}
      float hb(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vb(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hb(i),hb(i+vec2(1,0)),f.x),mix(hb(i+vec2(0,1)),hb(i+vec2(1,1)),f.x),f.y);}
      void main(){vec4 c=texture2D(tC,v);float d=texture2D(tD,v).x;vec3 p=olho(v);float z=d<.99999?-p.z:600.;float ao=0.,f=0.,w=0.;
        for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec3 a=texture2D(tA,v+(vec2(x,y)+.5)*uMeio).xyz;float k=exp(-abs(a.z-z)*6./max(1.,z*.35))+1e-4;ao+=a.x*k;w+=k;f+=a.y;}ao/=w;f/=16.;
        float l=dot(c.rgb,vec3(.3,.59,.11));c.rgb*=mix(vec3(1.),mix(vec3(ao),pow(vec3(ao),vec3(.75,.95,1.1)),.6),mix(1.,.45,smoothstep(.5,1.6,l)));
        if(uEsp>.5&&c.a<.97){vec4 s=(texture2D(tS,v+uMeio*vec2(.7,.3))+texture2D(tS,v+uMeio*vec2(-.7,-.3))+texture2D(tS,v+uMeio*vec2(-.3,1.1))+texture2D(tS,v+uMeio*vec2(.3,-1.1)))*.25;c.rgb=c.rgb*(1.-s.a)+s.rgb;}
        if(d<.99999){vec3 m=(uMundo*vec4(p,1.)).xyz;${BANHO}float dist=length(p),mist=(1.-exp(-max(0.,dist-14.)*.0075))*exp(-max(0.,m.y-1.5)*.11)*.34;float s=pow(max(0.,dot(normalize(m-uCam),uSun)),5.);c.rgb=mix(c.rgb,uHor*(.75+.15*uNoite)+uSunCol*s*.16,mist);
          if(uManha>.02&&m.y<33.&&distance(m.xz,uOrg)<330.){float gy=max(land(m.xz).r,.1),alt=max(0.,m.y-gy-.25);if(alt<9.){vec2 q=m.xz*.021+uTime*vec2(.011,.006);float n=vb(q)*.62+vb(q*2.7+uTime*.013)*.38,bruma=uManha*(1.-uTempo*.7)*(1.-exp(-max(0.,dist-9.)*.03))*exp(-alt*(.42+.5*n))*smoothstep(24.,7.,gy)*mix(.3,1.,smoothstep(.1,1.6,gy))*(.16+.84*smoothstep(.36,.68,n))*.62;c.rgb=mix(c.rgb,uHor*.92+uSunCol*(.07+s*.3),bruma);}}} // névoa rasteira da manhã: bancos que andam devagar e somem com o sol alto
        c.rgb+=uSunCol*vec3(1.,.86,.66)*f*mix(.34,.12,uNoite);gl_FragColor=vec4(c.rgb,1.);}` });
  }
  qualidade(alta) { this.m1.defines.NA = alta ? 14 : 8; this.m1.defines.NF = alta ? 28 : 18; this.m1.needsUpdate = true; const n = alta ? 26 : 18, p = alta ? '1.27' : '1.42'; if (this.m3.defines.NS !== n) { this.m3.defines.NS = n; this.m3.defines.PASSO = p; this.m3.needsUpdate = true; } }
  setSize(w, h) { this.w = w; this.h = h; for (const r of [this.rt, this.rs]) r.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)); }
  render(r, saida, entrada) {
    const c = this.camera, u = this.u, s = u.uSol.value; u.tD.value = entrada.depthTexture; u.uInv.value.copy(c.projectionMatrixInverse); u.uProj.value.copy(c.projectionMatrix); u.uPx.value.set(1 / this.w, 1 / this.h); u.uNF.value.set(c.near, c.far);
    const f = c.getWorldDirection(new THREE.Vector3()).dot(this.U.uSun.value); s.copy(this.U.uSun.value).multiplyScalar(500).add(c.position).project(c); s.x = s.x * 0.5 + 0.5; s.y = s.y * 0.5 + 0.5; s.z = f > 0 ? THREE.MathUtils.smoothstep(f, 0.25, 0.75) : 0;
    this.q.material = this.m1; r.setRenderTarget(this.rt); this.q.render(r); if (this.espelhos) { const e = this.m3.uniforms; e.tC.value = entrada.texture; e.uMundo.value.copy(c.matrixWorld); this.q.material = this.m3; r.setRenderTarget(this.rs); this.q.render(r); } const m = this.m2.uniforms; m.tS.value = this.rs.texture; m.uEsp.value = this.espelhos ? 1 : 0; m.tA.value = this.rt.texture; m.tC.value = entrada.texture; m.uMundo.value.copy(c.matrixWorld); m.uCam.value.copy(c.position); m.uMeio.value.set(1 / this.rt.width, 1 / this.rt.height); this.q.material = this.m2; r.setRenderTarget(this.renderToScreen ? null : saida); this.q.render(r);
  }
  dispose() { this.rt.dispose(); this.rs.dispose(); this.m3.dispose(); this.m1.dispose(); this.m2.dispose(); }
}
