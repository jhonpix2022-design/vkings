// Guarda online das contas: cada pessoa tem uma área só dela, reconhecida pelo login do Claude. No site próprio quem guarda é o servidor dele (site.js), com nome e senha. Sem nenhum dos dois, o jogo segue local.
import { site, possivel } from './site.js';
const ESPERA = 30000, LIMITE = 180000, marca = () => [...crypto.getRandomValues(new Uint8Array(8))].map((x) => x.toString(16).padStart(2, '0')).join('');
export const eco = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return s.length + '.' + (h >>> 0).toString(36); };
const prazo = (p, ms) => Promise.race([p, new Promise((_, nao) => setTimeout(() => nao({ code: 'unavailable', message: 'demorou' }), ms))]);

export class Nuvem {
  // C: as contas deste navegador. estado: procurando, ligada, nao (sem serviço), leitura (não pode gravar), cheia, fora (caiu; tenta de novo)
  constructor(C) { Object.assign(this, { C, estado: window.claude?.use || possivel ? 'procurando' : 'nao', site: null, longe: new Map(), ultima: 0, timer: 0, fila: null }); if (this.estado === 'procurando') this.ligar(); }
  get ligada() { return !!this.uid; }
  mudar(e) { if (this.estado === e) return; this.estado = e; this.C.nuvemMudou(); }
  async ligar() {
    if (possivel) return this.ligarSite(); try {
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]), uid = db && user ? await user.id() : null; if (!uid) return this.mudar('nao');
      this.col = db.collection('data/users/' + uid); const l = await this.lista(); this.uid = uid; this.C.chegou(l); this.mudar('ligada'); this.agora();
    } catch (e) { console.warn('Nuvem:', e?.code || e); if (this.vezes >= 5 || !['unavailable', 'resource_exhausted'].includes(e?.code)) return this.mudar('nao'); this.vezes = (this.vezes || 0) + 1; this.mudar('fora'); setTimeout(() => this.ligar(), 4000 * this.vezes); }
  }
  // ---------- no site próprio: estado 'porta' = servidor achado, ninguém entrou ----------
  async ligarSite() { const s = this.site ||= await site(); if (!s) { this.mudar('nao'); if (s === undefined) setTimeout(() => this.ligarSite(), 60000); return; } // fora do ar: joga sem conta e procura de novo daqui a pouco
    this.col = s.col; if (!s.uid) return this.mudar('porta'); try { await this.puxar(); } catch (e) { if (e?.code === 'entre') { s.uid = null; return this.mudar('porta'); } this.mudar('fora'); setTimeout(() => { if (!this.uid && s.uid) this.ligarSite(); }, 6000); } }
  async puxar() { const l = await this.lista(); this.uid = this.site.uid; this.C.chegou(l); this.mudar('ligada'); this.agora(); }
  async sairSite() { await this.fila; this.uid = null; await this.site.sair(); this.mudar('porta'); }
  // lê tudo; só vale a resposta confirmada pelo servidor, nunca uma cópia guardada
  async lista() { const q = await prazo(this.col.get(), 20000); if (q.metadata?.fromCache) throw { code: 'unavailable' }; this.longe.clear(); for (const d of q.docs) this.longe.set(d.id, d.data()); return this.longe; }
  // chamada a cada gravação local: junta tudo num envio a cada 30 s
  guardou() { if (!this.uid || this.timer) return; this.timer = setTimeout(() => { this.timer = 0; this.enviar(); }, Math.max(1500, ESPERA - (Date.now() - this.ultima))); }
  agora() { if (!this.uid) return; const a = this.C.sessao; if (a && !a.dono) a.dono = this.uid; clearTimeout(this.timer); this.timer = 0; return this.enviar(); }
  enviar() { return this.fila = Promise.resolve(this.fila).then(() => this.enviarJa()).catch((e) => console.warn('Nuvem:', e)); } // um envio por vez
  async enviarJa() {
    for (const c of this.C.minhas()) {
      if (c.conflito) continue; const s = JSON.stringify(this.C.saga(c) || null), e = eco(s); if (c.base && c.eco === e) continue; if (s.length > LIMITE) { this.mudar('cheia'); continue; }
      try {
        const antes = await prazo(this.col.doc(c.id).get(), 20000); if (antes.metadata?.fromCache) throw { code: 'unavailable' }; const v = antes.exists ? antes.data() : null; if (v && v.marca !== c.base) { this.longe.set(c.id, v); this.C.chegou(new Map([[c.id, v]])); continue; } // outro aparelho gravou
        const novo = { nome: c.nome, heroi: c.heroi || '', criada: c.criada || Date.now(), hora: Date.now(), marca: marca(), saga: s }; await prazo(this.col.doc(c.id).set(novo), 25000); this.longe.set(c.id, novo); Object.assign(c, { base: novo.marca, eco: e, hora: novo.hora, dono: this.uid }); this.ultima = Date.now(); this.C.gravar(); this.mudar('ligada'); this.C.nuvemMudou();
      } catch (x) {
        console.warn('Nuvem:', x?.code || x); this.ultima = Date.now(); if (x?.code === 'entre') { this.uid = null; this.site.uid = null; return this.mudar('porta'); } if (x?.code === 'invalid_argument') return this.mudar('leitura'); if (x?.code === 'quota_exceeded') return this.mudar('cheia'); if (['unavailable', 'resource_exhausted'].includes(x?.code) || !x?.code) { this.mudar('fora'); return this.guardou(); } return this.mudar('nao');
      }
    }
  }
  async apagar(c) { if (this.site) { await this.fila; await this.site.apagar(); this.uid = null; this.longe.clear(); return this.mudar('porta'); } const v = { apagada: true, marca: marca(), hora: Date.now() }; await this.fila; await prazo(this.col.doc(c.id).set(v), 25000); this.longe.set(c.id, v); } // fica um aviso, para os outros aparelhos também tirarem
}
