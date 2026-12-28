// Carregamento assíncrono: fila com prioridade, cache compartilhado e limite de memória.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { endireitar } from './fusao.js'; import { previa } from './previa.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const pesoTex = (t) => { const m = t.mipmaps; if (m?.length && m[0]?.data) return m.reduce((a, x) => a + x.data.byteLength, 0); const i = t.image; return i?.width ? i.width * i.height * 4 * 1.33 : 0; };
// o gerador grava as coordenadas de textura divididas por 4 para caberem em 16 bits; aqui voltam a metros
function abrirUV(g) { const f = new Set(); g.scene.traverse((o) => { const a = o.geometry?.attributes.uv; if (!a || !/^PBR_/.test(o.material.name) || !g.asset.extras?.uv4 || f.has(o.geometry)) return; f.add(o.geometry); const u = new Float32Array(a.count * 2); for (let i = 0; i < a.count; i++) { u[i * 2] = a.getX(i) * 4; u[i * 2 + 1] = a.getY(i) * 4; } o.geometry.setAttribute('uv', new THREE.BufferAttribute(u, 2)); }); return g; }
export class Ativos {
  constructor(renderer, { base = './personagens/pronto/', paralelo = 6, limiteMB = matchMedia('(pointer:coarse)').matches ? 200 : 380 } = {}) {
    Object.assign(this, { base, paralelo, limite: limiteMB * 1048576, cache: new Map(), fila: [], ativos: 0, bytes: 0, relogio: 0 });
    this.ktx = new KTX2Loader().setTranscoderPath('./lib/jsm/libs/basis/').detectSupport(renderer);
    this.gltf = new GLTFLoader().setKTX2Loader(this.ktx).setMeshoptDecoder(MeshoptDecoder);
    this.gltf.register((p) => { if (this.semBlob) p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'hrafnvik' }; }); // alguns sites bloqueiam fetch(blob:)
    this.sonda = fetch(URL.createObjectURL(new Blob(['1']))).then(() => { this.semBlob = false; }, () => { this.semBlob = true; });
  }
  async manifesto() { try { const u = this.base + 'manifesto.json', b = await previa(u)?.catch(() => null), r = b || await fetch(u); this.man = b ? JSON.parse(new TextDecoder().decode(b)) : r.ok ? await r.json() : null; } catch { this.man = null; } return this.man ||= { personagens: {}, pecas: {}, teste: {}, animacoes: {}, texturas: {} }; }
  // prioridade maior sai antes da fila; o mesmo arquivo nunca é baixado duas vezes
  pedir(url, prioridade = 0) {
    let e = this.cache.get(url); if (e) { e.prioridade = Math.max(e.prioridade, prioridade); return e.promessa; }
    e = { url, prioridade, usos: 0, bytes: 0, visto: 0 }; e.promessa = new Promise((ok, no) => { e.ok = ok; e.no = no; }); e.promessa.catch(() => {}); this.cache.set(url, e); this.fila.push(e); queueMicrotask(() => this.girar()); return e.promessa;
  }
  girar() {
    this.fila.sort((a, b) => b.prioridade - a.prioridade);
    while (this.ativos < this.paralelo && this.fila.length) {
      const e = this.fila.shift(); this.ativos++;
      this.sonda.then(() => /\.glb$/i.test(e.url) ? this.bruto(e.url).then((b) => b ? this.gltf.parseAsync(b, '') : this.gltf.loadAsync(this.end(e.url))).then(abrirUV).then(endireitar) : this.textura(e.url)).then((r) => { e.valor = r; e.bytes = this.pesar(r); this.bytes += e.bytes; e.visto = ++this.relogio; e.ok(r); this.limpar(); }, (err) => { this.cache.delete(e.url); console.warn('Falha ao carregar', e.url, err?.message || err); e.no(err); }).finally(() => { this.ativos--; this.girar(); });
    }
  }
  // versão empacotada (tools/empacotar.mjs): vários arquivos num só; cada pacote é baixado uma vez e fatiado
  async bruto(url) { const l = this.man?.pacotes?.[url]; if (!l) return null; const [n, ini, tam] = l; let p = (this.pacotes ||= new Map()).get(n);
    if (!p) { const busca = () => fetch(this.base + n).then((r) => { if (!r.ok) throw new Error('pacote ' + r.status); return r.arrayBuffer(); }); p = previa(this.base + n)?.catch(busca) || busca(); p.catch(() => this.pacotes.delete(n)); this.pacotes.set(n, p); } const r = (await p).slice(ini, ini + tam); clearTimeout(p.fim); p.fim = setTimeout(() => this.pacotes.delete(n), 15000); /* solta a memória; se precisar de novo, vem do cache do navegador */ return r; }
  end(url) { const v = this.man?.versoes?.[url]; return this.base + (v ? url.replace('@', '-') + '?v=' + v : url); /* no site as pastas não levam arroba: a Cloudflare redireciona esse endereço sem fim */ } // o endereço muda quando o arquivo muda, então o navegador pode guardar para sempre
  async textura(url) { const b = await this.bruto(url); if (b && /\.ktx2$/i.test(url)) return new Promise((ok, no) => this.ktx.parse(b, ok, no)); return /\.ktx2$/i.test(url) ? this.ktx.loadAsync(this.end(url)) : new THREE.TextureLoader().loadAsync(this.end(url)); }
  async local(buffer) { await this.sonda; return this.gltf.parseAsync(buffer, ''); }
  pesar(r) { if (r.isTexture) return pesoTex(r); let b = 0; const v = new Set(); r.scene.traverse((o) => { if (!o.isMesh) return; const g = o.geometry; if (!v.has(g)) { v.add(g); for (const a of [...Object.values(g.attributes), g.index]) { const d = a && (a.data?.array || a.array); if (d && !v.has(d)) { v.add(d); b += d.byteLength; } } } for (const k in o.material) { const t = o.material[k]; if (t?.isTexture && !v.has(t)) { v.add(t); b += pesoTex(t); } } }); return b; }
  reter(url) { const e = this.cache.get(url); if (e) { e.usos++; e.visto = ++this.relogio; } }
  soltar(url) { const e = this.cache.get(url); if (e) { e.usos = Math.max(0, e.usos - 1); this.limpar(); } }
  limpar() { // acima do limite, descarta o que ninguém usa, do mais antigo para o mais novo
    if (this.bytes <= this.limite) return; const l = [...this.cache.values()].filter((e) => e.valor && !e.usos && !e.valor.isTexture && !e.fixo).sort((a, b) => a.visto - b.visto);
    for (const e of l) { if (this.bytes <= this.limite) break; this.cache.delete(e.url); this.bytes -= e.bytes; e.valor.scene.traverse((o) => { if (!o.isMesh) return; o.geometry.dispose(); for (const k in o.material) if (o.material[k]?.isTexture) o.material[k].dispose(); o.material.dispose(); }); this.aoDescartar?.(e.url); }
  }
}
