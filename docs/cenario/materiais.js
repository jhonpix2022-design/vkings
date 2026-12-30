// Texturas e materiais do cenário: solo em camadas, madeira, telha, palha, pedra e folhagem.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { tune, U, NOISE, MAPFN } from '../world.js';

export const SOLO = ['grama', 'terra', 'rocha', 'areia', 'floresta', 'neve'];
const MEDIA = { grama: '#454c24', terra: '#6b5238', rocha: '#6e6a64', areia: '#b39e7b', floresta: '#42321f', neve: '#dfe5ee', casca: '#5b4536', betula: '#d6d0c2', tabua: '#83644a', telha: '#75695d', palha: '#7d6a42', pano: '#c9bfa9', ramo: '#2b3f1c', folhagem: '#b5862c', capim: '#55632d' };

const GANHO = { tabua: 2.3, casca: 2.1, telha: 1.5, palha: 1.35, pano: 1.15, cantaria: 1.55, calcada: 1.5, reboco: 1.2 };
export class Cenario {
  constructor(renderer) { this.renderer = renderer; this.tex = {}; this.cache = new Map(); }
  async carregar(aoAvancar) {
    const ktx = new KTX2Loader().setTranscoderPath('./lib/jsm/libs/basis/').detectSupport(this.renderer), gltf = new GLTFLoader().setKTX2Loader(ktx); let n = 0;
    const um = async (arq) => { const g = await gltf.loadAsync(`./cenario/${arq}.glb`), l = await g.parser.getDependencies('material'); for (const m of l) this.tex[m.name] = { cor: m.map, normal: m.normalMap, orm: m.roughnessMap }; aoAvancar?.(++n / 2); };
    const r = await Promise.allSettled([um('solo'), um('obras')]); r.forEach((x) => { if (x.reason) console.warn('Texturas do cenário indisponíveis; usando cores lisas.', x.reason?.message || x.reason); }); ktx.dispose();
    const an = Math.min(matchMedia('(pointer:coarse)').matches ? 4 : 12, this.renderer.capabilities.getMaxAnisotropy()); for (const t of Object.values(this.tex)) for (const k in t) if (t[k]) { t[k].wrapS = t[k].wrapT = THREE.RepeatWrapping; t[k].anisotropy = an; }
    this.solo = Object.fromEntries(['cor', 'normal', 'orm'].map((k) => [k, this.pilha(k, an)])); return this;
  }
  pilha(k, an) { // seis texturas num só bloco: o solo inteiro usa 3 leituras em vez de 18
    const l = SOLO.map((n) => this.tex[n]?.[k]); let a;
    if (l.every((t) => t && t.format === l[0].format && t.mipmaps.length === l[0].mipmaps.length)) {
      const mips = l[0].mipmaps.map((m, i) => { const T = m.data.constructor, tam = m.data.length, d = new T(tam * l.length); l.forEach((t, j) => d.set(t.mipmaps[i].data, j * tam)); return { data: d, width: m.width, height: m.height }; }), b = l[0].mipmaps[0];
      a = new THREE.CompressedArrayTexture(mips, b.width, b.height, l.length, l[0].format, l[0].type); a.minFilter = THREE.LinearMipmapLinearFilter; a.magFilter = THREE.LinearFilter; a.anisotropy = an; l.forEach((t) => t.dispose()); SOLO.forEach((n) => { if (n !== 'rocha' && n !== 'floresta') delete this.tex[n]; });
    } else { const d = new Uint8Array(SOLO.length * 4), c = new THREE.Color(); SOLO.forEach((n, i) => { c.set(MEDIA[n]).convertLinearToSRGB(); d.set(k === 'cor' ? [c.r * 255, c.g * 255, c.b * 255, 255] : k === 'normal' ? [128, 128, 255, 255] : [255, 230, 128, 255], i * 4); }); a = new THREE.DataArrayTexture(d, 1, 1, SOLO.length); }
    if (k === 'cor') a.colorSpace = THREE.SRGBColorSpace; a.wrapS = a.wrapT = THREE.RepeatWrapping; a.needsUpdate = true; return a;
  }
  // material comum de construção; a cor por vértice traz sujeira, sombra e pintura
  de(nome, o = {}) {
    const ch = nome + JSON.stringify(o); if (this.cache.has(ch)) return this.cache.get(ch); const t = this.tex[nome]; let m;
    if (nome === 'ferro') m = new THREE.MeshStandardMaterial({ color: '#6d6a66', roughness: 0.42, metalness: 0.7, vertexColors: true });
    else m = new THREE.MeshStandardMaterial({ map: t?.cor || null, color: t?.cor ? new THREE.Color().setScalar(GANHO[nome] || 1) : MEDIA[nome] || '#888', normalMap: t?.normal || null, normalScale: new THREE.Vector2(1, -1), roughnessMap: t?.orm || null, roughness: 1, vertexColors: true, ...o }); m.name = 'obra:' + nome;
    const frio = ['telha', 'palha', 'casca'].includes(nome); this.cache.set(ch, tune(m, frio ? 'obraN' : 'obra', !frio ? undefined : ((s) => { // neve acumulada no que olha para cima, só em Vetrheim
      s.uniforms.uGelo = U.uGelo; s.uniforms.uMusgo = { value: nome === 'telha' ? 1 : nome === 'palha' ? 0.72 : 0 }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNg;varying vec3 vPg;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvNg=mat3(modelMatrix)*objectNormal;vPg=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNg,vPg;uniform float uGelo,uMusgo;' + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\nif(uMusgo>0.){float nm=vn(vPg.xz*.55+vPg.y*.4)*.6+vn(vPg.xz*2.1+vPg.y*1.3)*.4,mu=smoothstep(.5,.72,nm+(.5-alt)*.12*uMusgo)*smoothstep(.12,.5,normalize(vNg).y)*uMusgo,es=vn(vec2((vPg.x+vPg.z)*2.6,vPg.y*.35)),lu=dot(diffuseColor.rgb,vec3(.3,.6,.1));vec3 vl=mix(vec3(lu)*vec3(1.06,1.,.88),diffuseColor.rgb,.62)*mix(.74,1.12,es);diffuseColor.rgb=mix(vl,mix(vec3(.05,.072,.02),vec3(.15,.17,.05),smoothstep(.02,.2,lu)),mu*.8*(1.-uGelo));}\nif(uGelo>0.){float g=smoothstep(.38,.62,normalize(vNg).y+(fb(vPg.xz*1.3+vPg.y)-.45)*.7)*uGelo;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.79,.9),g*.94);}');
    }))); return m;
  }
  pedra(terra) { // rocha projetada pelos três eixos do mundo, com musgo por cima
    const k = terra ? '_terra' : '_pedra'; if (this[k]) return this[k]; const cd = terra ? '1.' : '2.', S = this.solo;
    return this[k] = tune(new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true }), terra ? 'cova' : 'pedra', (s) => {
      Object.assign(s.uniforms, { uMolha: U.uMolha, tC: { value: S.cor }, tN: { value: S.normal }, tO: { value: S.orm } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vN;').replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        { mat4 im=modelMatrix;
        #ifdef USE_INSTANCING
        im=modelMatrix*instanceMatrix;
        #endif
        vW=(im*vec4(position,1.)).xyz;vN=normalize(mat3(im)*objectNormal); }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vN;uniform highp sampler2DArray tC,tN,tO;uniform float uMolha;' + NOISE + TRIP)
        .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 gw=normalize(vN),tw=pow(abs(gw),vec3(4.));tw/=tw.x+tw.y+tw.z;float e=.38;
        vec3 rc=trip(tC,${cd},vW*e,tw),ro=trip(tO,${cd},vW*e,tw),ru=tripN(vW*e,tw);vec3 fl=texture(tC,vec3(vW.xz*.4,4.)).rgb;
        float mu=smoothstep(.55,.9,gw.y+ru.y*.5+(ro.z-.5)*.35+(vn(vW.xz*1.7)-.5)*.6)*${terra ? '.0' : '.8'};
        diffuseColor.rgb*=mix(rc*1.55,mix(fl*1.4,vec3(.085,.105,.03),.55),mu);diffuseColor.rgb*=mix(.66,1.16,smoothstep(.15,.75,ro.z))*mix(1.,.72,uMolha);float rug=mix(mix(ro.y*.8,.95,mu),.3,uMolha*.85);vec3 Nw=normalize(gw+ru*(1.-.5*mu)*1.45);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rug;').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(Nw,0.)).xyz);');
    });
  }
}
const TRIP = `
vec3 trip(highp sampler2DArray t,float l,vec3 p,vec3 w){return texture(t,vec3(p.z,-p.y,l)).rgb*w.x+texture(t,vec3(p.x,p.z,l)).rgb*w.y+texture(t,vec3(p.x,-p.y,l)).rgb*w.z;}
vec3 tripN(vec3 p,vec3 w){vec2 a=texture(tN,vec3(p.z,-p.y,2.)).xy*2.-1.,b=texture(tN,vec3(p.x,p.z,2.)).xy*2.-1.,c=texture(tN,vec3(p.x,-p.y,2.)).xy*2.-1.;return vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,-b.y)*w.y+vec3(c.x,c.y,0.)*w.z;}
`;

// mesmo ruído do relevo, pronto numa textura que emenda a cada 8 unidades (r: 4 oitavas, g: 1)
function ruidoTex() {
  const N = 256, d = new Uint8Array(N * N * 4), h = (x, y, k) => { const s = Math.sin((((x % k) + k) % k) * 127.1 + (((y % k) + k) % k) * 311.7 + k) * 43758.5453; return s - Math.floor(s); }, vn = (x, y, k) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h(i, j, k) * (1 - u) + h(i + 1, j, k) * u) * (1 - v) + (h(i, j + 1, k) * (1 - u) + h(i + 1, j + 1, k) * u) * v; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, a = 0.5; for (let o = 0; o < 4; o++) { const k = 8 * 2 ** o; s += a * vn(x / N * k, y / N * k, k); a *= 0.5; } d.set([s * 255, vn(x / N * 16, y / N * 16, 16) * 255, 0, 255], (y * N + x) * 4); }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export function materialSolo(c, I) {
  const S = c.solo;
  return tune(new THREE.MeshStandardMaterial({ roughness: 1 }), 'solo', (s) => {
    Object.assign(s.uniforms, { uMap: { value: I.mapa }, uOrg: { value: I.org }, uNeve: { value: new THREE.Vector2(...I.neve) }, uTom: { value: new THREE.Vector3(...I.tom) }, uDet: U.uDet, uMolha: U.uMolha, uChuva: U.uChuva, tR: { value: ruidoTex() }, tC: { value: S.cor }, tN: { value: S.normal }, tO: { value: S.orm } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vN;uniform highp sampler2DArray tC,tN,tO;uniform sampler2D tR;uniform float uDet,uMolha,uChuva;uniform vec2 uNeve;uniform vec3 uTom;' + MAPFN + TRIP + `
      vec2 px,py,qx,qy;
      vec4 lc(float l,float k,vec2 o,float longe){vec2 p=vW.xz*k+o;vec3 a=textureGrad(tC,vec3(p,l),px*k,py*k).rgb;if(longe>.01){mat2 m=mat2(.8,.6,-.6,.8);vec2 q=m*vW.xz*k*.27;a=mix(a,textureGrad(tC,vec3(q,l),m*px*k*.27,m*py*k*.27).rgb,longe*.65);}return vec4(a,1.);}
      vec3 lo(float l,float k){return textureGrad(tO,vec3(vW.xz*k,l),px*k,py*k).rgb;}
      vec3 ln(float l,float k,vec2 o){vec2 n=textureGrad(tN,vec3(vW.xz*k+o,l),px*k,py*k).xy*2.-1.;return vec3(n.x,0.,-n.y);}`)
      .replace('#include <color_fragment>', `
      px=dFdx(vW.xz);py=dFdy(vW.xz);vec3 gw=normalize(vN);float dv=length(vViewPosition),longe=smoothstep(7.,42.,dv);
      float big=texture2D(tR,vW.xz*.035/8.).r,mid=texture2D(tR,vW.xz*.4/8.).r,gr=texture2D(tR,vW.xz*.11).g;if(uDet<.5)longe=0.;vec4 L=land(vW.xz);
      float up=gw.y+(mid-.45)*.14,copa=L.b;
      float sn=smoothstep(uNeve.x,uNeve.y,vW.y+(big-.45)*min(20.,uNeve.y*1.2))*smoothstep(.56,.76,up),rk=smoothstep(.86,.74,up),sd=smoothstep(2.9,1.5,vW.y+(mid-.45)*2.);
      float tri=sn>.02?smoothstep(.2,.52,L.g+(mid-.45)*.35)*smoothstep(.72,.9,gw.y):0.,gasto=tri*smoothstep(.44,.95,L.g*.8+(mid-.45)*1.7); // neve pisada: nas trilhas e ruas ela fica batida (as marcas de bota estão em pegadas.js) e no mais gasto a terra aparece
      float w[6];w[5]=sn*(1.-.66*gasto);w[2]=rk*(1.-sn);float r=1.-w[5]-w[2];w[3]=r*sd;r-=w[3];w[1]=r*smoothstep(.3,.72,L.g+(mid-.45)*.75);r-=w[1];w[4]=r*smoothstep(.22,.62,copa+(mid-.45)*.7);w[0]=r-w[4];
      float K[6];K[0]=.42;K[1]=.36;K[2]=.13;K[3]=.33;K[4]=.36;K[5]=.2;
      vec3 O[6];float top=0.;vec3 tw=pow(abs(gw),vec3(3.));tw/=tw.x+tw.y+tw.z;
      for(int i=0;i<6;i++){O[i]=vec3(1.,.9,.5);if(w[i]>.01){O[i]=i==2?trip(tO,2.,vW*K[2],tw):lo(float(i),K[i]);w[i]*=1.;top=max(top,w[i]+O[i].z*.45*min(1.,w[i]*6.));}}
      float soma=0.;for(int i=0;i<6;i++){w[i]=w[i]>.01?max(0.,w[i]+O[i].z*.45*min(1.,w[i]*6.)-top+.2):0.;soma+=w[i];}
      vec3 c=vec3(0.),nn=vec3(0.);float rug=0.,ao=0.;vec3 Eo=normalize(cameraPosition-vW);vec2 inc=Eo.xz/max(Eo.y,.4)*.075*uDet*smoothstep(14.,5.,dv); // o relevo se desloca com o olhar
      for(int i=0;i<6;i++){float q=w[i]/soma;if(q<.004)continue;vec3 a;
        if(i==2){a=trip(tC,2.,vW*K[2],tw);if(uDet>.5)a=mix(a,trip(tC,2.,vW*K[2]*.23,tw),.45);a*=1.5*(.8+.5*texture2D(tR,vec2(vW.x+vW.z,vW.y*2.6)*.025).r);if(uDet>.5)nn+=q*tripN(vW*K[2],tw)*1.25;if(uDet>.5&&dv<30.){float fp=smoothstep(30.,10.,dv);vec3 pf=vW*.61+.37;a*=mix(1.,clamp(dot(trip(tC,2.,pf,tw),vec3(.3,.6,.1))*6.6,.45,1.8),.75*fp);nn+=q*tripN(pf,tw)*.95*fp;}} // de perto a pedra ganha grão fino
        else{vec2 of=inc*(O[i].z-.5)*K[i];a=lc(float(i),K[i],of,longe).rgb;if(dv<70.&&uDet>.5)nn+=q*ln(float(i),K[i],of)*1.3;a*=mix(1.,mix(.68,1.18,smoothstep(.1,.8,O[i].z)),uDet*smoothstep(60.,12.,dv));
          if(i==0)a*=mix(vec3(1.7,1.75,1.25),vec3(2.9,2.3,1.5),smoothstep(.3,.65,big+(gr-.5)*.12))*(.8+.45*mid);
          else if(i==1)a=mix(vec3(dot(a,vec3(.3,.6,.1))),a,.68)*vec3(1.42,1.4,1.36)*(.75+.45*mid),a=mix(a,vec3(.30,.285,.275)*(.7+.6*O[i].z),.42*sn);else if(i==4){float lf=dot(a,vec3(.3,.6,.1)),mg=smoothstep(.47,.6,mid*.62+big*.38+(O[i].z-.5)*.16);a=mix(mix(vec3(lf),a,.72)*1.32,mix(vec3(.018,.03,.007),vec3(.125,.165,.038),smoothstep(.004,.075,lf+(O[i].z-.5)*.05)),mg*.8);}else if(i==3)a*=.95;else if(i==5&&tri>.01){a*=mix(vec3(1.),vec3(.61,.59,.60)*(.82+.4*mid),tri);}}
        c+=a*q;rug+=O[i].y*q;ao+=O[i].x*q;}
      float molh=smoothstep(.95,-.1,vW.y+(mid-.5)*.4);c*=mix(1.,.42,molh);rug=mix(rug,.32,molh*.8);float poca=uMolha*(1.-sn)*smoothstep(.75,.95,gw.y),lama=smoothstep(.337,.314,mid-(O[1].z-.5)*.05)*smoothstep(.35,.7,w[1]/soma)*smoothstep(.96,.99,gw.y)*(1.-sn)*(1.-molh)*.95; // poças que nunca secam na terra batida
      c*=mix(1.,.6,uMolha*(1.-sn)*(1.-molh));rug=mix(rug,mix(.62,.12,smoothstep(.5,.34,mid)*w[1]/soma),poca);nn*=mix(1.,.45,poca*smoothstep(.5,.34,mid)*w[1]/soma);c=mix(c,mix(c*.3,vec3(.04,.031,.022),.7),lama);rug=mix(rug*.92,.09,lama);nn*=1.-.93*lama;
      c*=mix(1.,.86,smoothstep(.1,1.,copa));c*=mix(uTom,vec3(1.),sn);if(uDet>.5){ // de longe: ravinas, veios e capim falhado no lugar de cor lisa
        float lg=smoothstep(18.,70.,dv);if(lg>.01){vec2 u1=vW.xz*.0125+vW.y*.004,u2=vW.xz*.043-vW.y*.011;float e1=.012,e2=.02,a0=texture2D(tR,u1).r,b0=texture2D(tR,u2).r;vec2 gA=vec2(texture2D(tR,u1+vec2(e1,0.)).r-a0,texture2D(tR,u1+vec2(0.,e1)).r-a0),gB=vec2(texture2D(tR,u2+vec2(e2,0.)).r-b0,texture2D(tR,u2+vec2(0.,e2)).r-b0);
          float pe=w[2]/soma,ch=(1.-w[3]/soma)*(1.-smoothstep(.0,.1,-vW.y));nn-=vec3(gA.x*2.6+gB.x*1.9,0.,gA.y*2.6+gB.y*1.9)*lg*ch*mix(.75,2.1,pe);
          float veio=smoothstep(.35,.62,texture2D(tR,vec2((vW.x+vW.z)*.006,vW.y*.075+a0*.35)).r);c*=mix(1.,mix(.62,1.22,veio)*mix(.8,1.15,smoothstep(.35,.6,b0)),lg*pe);
          c*=mix(vec3(1.),mix(vec3(.72,.78,.7),vec3(1.22,1.14,.92),smoothstep(.36,.58,b0*.6+a0*.4)),lg*(w[0]+w[4])/soma);}}
      diffuseColor.rgb=c;vec3 Nw=normalize(gw+nn*mix(1.,.6,longe));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rug,.08,1.);').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(Nw,0.)).xyz);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor=mix(material.specularColor,vec3(.2),max(lama,poca*smoothstep(.5,.34,mid)*w[1]/soma));').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=1.+2.1*smoothstep(.15,.9,copa)*(1.-.75*sn);{vec3 b=reflectedLight.directSpecular;b*=1.-.985*min(uChuva*1.8,1.)*smoothstep(.07,.18,b.b/max(b.r,.001)); /* céu fechado: o sol não brilha no molhado, o fogo sim */ reflectedLight.directSpecular=b*mix(1.,.35,lama)/(1.+max(b.r,max(b.g,b.b))*mix(1.1,.55,lama));}');
  });
}
