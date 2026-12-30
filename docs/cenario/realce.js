// Realce das superfícies: relevo de verdade visto de perto, desgaste, brilho nas partes gastas e o céu refletido em tudo.
import * as THREE from 'three';
const C = THREE.ShaderChunk, troca = (s, a, b) => { if (!s.includes(a)) console.warn('realce: trecho ausente', a.slice(0, 40)); return s.replace(a, b); };
// O céu refletido só acrescenta brilho. A luz difusa do cenário já vem do hemisfério; quem usa as duas (gente e bichos) define IBL_DIFUSO.
C.lights_fragment_maps = troca(C.lights_fragment_maps, 'iblIrradiance += getIBLIrradiance( geometryNormal );', '\n#ifdef IBL_DIFUSO\niblIrradiance += getIBLIrradiance( geometryNormal );\n#endif\n');
// Gente e bichos na sombra: a luz que volta do chão e do céu mostra a roupa e a armadura em vez de uma mancha preta.
const VOLTA = `#include <lights_fragment_end>
#if NUM_HEMI_LIGHTS > 0
{vec3 ceuV=hemisphereLights[0].skyColor,chaoV=hemisphereLights[0].groundColor;float cimaV=dot(normal,hemisphereLights[0].direction)*.5+.5;
#if NUM_DIR_LIGHTS > 0
chaoV+=directionalLights[0].color*vec3(.13,.108,.078)*saturate(dot(directionalLights[0].direction,hemisphereLights[0].direction)+.25);
#endif
float panoV=1.-metalnessFactor;reflectedLight.indirectDiffuse+=(material.diffuseColor+vec3(.02)*panoV)*mix(chaoV*1.35,ceuV*1.1,cimaV)*RECIPROCAL_PI*1.25;
reflectedLight.indirectSpecular+=material.specularColor*mix(chaoV,ceuV,cimaV)*metalnessFactor*.16;
float bordaV=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.5);reflectedLight.indirectSpecular+=ceuV*bordaV*(.25+.75*cimaV)*.035;}
#endif`;
export const difuso = (s) => { s.fragmentShader = '#define IBL_DIFUSO\n' + troca(s.fragmentShader, '#include <lights_fragment_end>', VOLTA); };

// profundidade do relevo em metros, brilho (menor = mais polido) e quanto a mancha larga quebra a repetição
export const RELEVO = { cantaria: [0.034, 0.62, 0.35], calcada: [0.042, 0.5, 0.35], reboco: [0.006, 0.8, 0.3], tabua: [0.012, 0.6, 0.5], telha: [0.022, 0.64, 0.5], palha: [0.03, 0.88, 0.45], casca: [0.03, 0.85, 0.4], betula: [0.008, 0.72, 0.35], pano: [0.003, 0.86, 0.25] };
const LISO = [0, 0.9, 0];
// (mesas e bancos ficam inteiros) letreiro, barraca, viga ou beiral entre a câmera e o herói se abre em pontos, como já fazem os ramos. uVao: folga até a parede mais próxima (0 = nada some, a câmera já cuida das paredes)
export const ABRE = '\n#ifdef USE_FOG\nif(uVao>0.){vec3 pj=uPlayer+vec3(0.,1.1,0.)-cameraPosition;float kj=dot(vFogW,pj)/max(dot(pj,pj),.01);if(kj>0.&&kj<.9&&vFogW.y+cameraPosition.y>uPlayer.y+1.3){float nj=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))));if(length(vFogW-pj*kj)<(.55+.35*nj)*min(1.,uVao*1.7)+uVao*(1.-kj)*(1.+.4*nj))discard;}}\n#endif\n';
export const abrir = (s, U) => { if (s.fragmentShader.includes('uniform vec3 uPlayer')) return; /* tronco e ramo já se abrem por conta própria */ s.uniforms.uVao = U.uVao; s.uniforms.uPlayer = U.uPlayer; s.fragmentShader = troca(troca(s.fragmentShader, '#include <common>', '#include <common>\nuniform float uVao;uniform vec3 uPlayer;'), '#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>' + ABRE); };
export function realcar(s, nome, U) {
  const [h, b, m] = RELEVO[nome] || LISO; s.uniforms.uRel = { value: new THREE.Vector3(h, b, m) }; s.uniforms.uDet = U.uDet; s.uniforms.uMolha = U.uMolha; let f = s.fragmentShader;
  f = troca(f, '#include <common>', '#include <common>\nuniform vec3 uRel;uniform float uDet,uMolha;\nfloat hP(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float graoP(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hP(i),hP(i+vec2(1,0)),f.x),mix(hP(i+vec2(0,1)),hP(i+vec2(1,1)),f.x),f.y);}');
  f = troca(f, '#include <map_fragment>', `
#ifdef USE_MAP
  vec2 uvP=vMapUv,uvx=dFdx(vMapUv),uvy=dFdy(vMapUv);float dvP=length(vViewPosition),perto=uDet*smoothstep(15.,7.,dvP),alt=.5;vec3 pvx=dFdx(vViewPosition),pvy=dFdy(vViewPosition);
  #if defined( USE_ROUGHNESSMAP ) && defined( USE_NORMALMAP_TANGENTSPACE )
  if(perto>.01&&uRel.x>0.){ // anda pela altura da textura até encontrar a superfície: fresta tem fundo, pedra tem volume
    vec3 Np=normalize(vNormal);
    #ifdef DOUBLE_SIDED
    Np*=gl_FrontFacing?1.:-1.;
    #endif
    vec3 a1=cross(pvy,Np),a0=cross(Np,pvx),Tp=a1*uvx.x+a0*uvy.x,Bp=a1*uvx.y+a0*uvy.y;float es=inversesqrt(max(max(dot(Tp,Tp),dot(Bp,Bp)),1e-20));vec3 Vp=normalize(vViewPosition),Vt=vec3(dot(Vp,-Tp*es),dot(Vp,-Bp*es),dot(Vp,Np));
    float dens=sqrt((dot(uvx,uvx)+dot(uvy,uvy))/max(dot(pvx,pvx)+dot(pvy,pvy),1e-12));vec2 passo=-Vt.xy/max(Vt.z,.28)*uRel.x*dens*perto/8.;float cam=1.,ant=1.,hp=0.;vec2 q=uvP;
    for(int i=0;i<8;i++){hp=textureGrad(roughnessMap,q,uvx,uvy).b;if(hp>=cam)break;ant=cam-hp;q+=passo;cam-=.125;}
    float dd=hp-cam;if(dd>0.&&cam<1.)q-=passo*(dd/(dd+ant));uvP=q;alt=hp;}
  #endif
  vec4 sampledDiffuseColor=textureGrad(map,uvP,uvx,uvy);
  if(uDet>.5&&uRel.z>0.){vec3 md=textureLod(map,uvP,9.).rgb;float lm=max(dot(md,vec3(.3,.6,.1)),.01);
    vec2 g=uvP*vec2(1.,.83)+.37;float larga=dot(textureLod(map,g*.21,3.).rgb,vec3(.3,.6,.1))/lm; // manchas largas: a parede deixa de parecer papel repetido
    sampledDiffuseColor.rgb=max(md*.1,md+(sampledDiffuseColor.rgb-md)*1.24)*mix(1.,clamp(larga,.55,1.45),uRel.z);
    float fino=uRel.x>.032?.62+.5*graoP(uvP*96.)+.3*graoP(uvP*31.):dot(textureGrad(map,uvP*4.3,uvx*4.3,uvy*4.3).rgb,vec3(.3,.6,.1))/lm;/* pedra e calçada: grão de verdade, sem tijolinhos dentro da pedra */sampledDiffuseColor.rgb*=mix(1.,clamp(fino,.6,1.4),perto*.42); // grão de perto
    sampledDiffuseColor.rgb*=mix(1.,mix(.62,1.1,smoothstep(.12,.6,alt)),perto);}
  diffuseColor*=sampledDiffuseColor;
#else
  float alt=.5,perto=0.;vec2 uvP=vec2(0.);
#endif`);
  f = troca(f, '#include <roughnessmap_fragment>', `float roughnessFactor=roughness;
#ifdef USE_ROUGHNESSMAP
  #ifdef USE_MAP
  roughnessFactor*=textureGrad(roughnessMap,uvP,uvx,uvy).g;
  #else
  roughnessFactor*=texture2D(roughnessMap,vRoughnessMapUv).g;
  #endif
#endif
  roughnessFactor*=mix(1.,uRel.y*mix(1.12,.86,smoothstep(.3,.8,alt)),step(.5,uDet));
  roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.34),uMolha*.8);diffuseColor.rgb*=1.-.3*uMolha;roughnessFactor=clamp(roughnessFactor,.06,1.);`);
  f = troca(f, '#include <normal_fragment_maps>', C.normal_fragment_maps.replace('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', `
  #ifdef USE_MAP
  vec3 mapN=textureGrad(normalMap,uvP,uvx,uvy).xyz*2.-1.;if(perto>.01){vec2 fN=uRel.x>.032?.5+.4*vec2(graoP(uvP*90.+vec2(.6,0.))-graoP(uvP*90.-vec2(.6,0.)),graoP(uvP*90.+vec2(0.,.6))-graoP(uvP*90.-vec2(0.,.6))):vec2(9.);if(fN.x<8.)fN=fN*2.-1.;else fN=textureGrad(normalMap,uvP*4.3,uvx*4.3,uvy*4.3).xy*2.-1.;mapN.xy=mapN.xy*(1.+.25*perto)+fN*.4*perto;}
  #else
  vec3 mapN=texture2D(normalMap,vNormalMapUv).xyz*2.-1.;
  #endif`));
  s.fragmentShader = espelho(f); abrir(s, U);
}
// o quanto o piso espelha viaja no canal alfa (que ninguém usa em superfície opaca) e o pós-processo desenha ali o que está à volta
export const espelho = (f) => troca(f, '#include <opaque_fragment>', '#include <opaque_fragment>\n#ifdef OPAQUE\ngl_FragColor.a=1.-.93*(1.-smoothstep(.1,.46,material.roughness));\n#endif');
