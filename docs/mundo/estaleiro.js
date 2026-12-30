// O que os marceneiros navais vendem. Preços, tamanho, bancos e casco: mude à vontade.
// k: tamanho em relação ao langskip; bancos: posição dos bancos (dois remadores cada); v: velocidade máxima
export const MODELOS = {
  faering: { nome: 'Faering', desc: 'barco pequeno, 2 remadores', k: 0.72, bancos: [2.4], casco: 60, v: 11.5, ouro: 60 },
  karve: { nome: 'Karve', desc: 'navio de viagem, 4 remadores', k: 0.87, bancos: [-3.4, 2.6], casco: 82, v: 13, ouro: 160 },
  langskip: { nome: 'Langskip', desc: 'navio de guerra viking, 8 remadores', k: 1, bancos: [-4.4, -2.9, 2.2, 3.7], casco: 100, v: 14, ouro: 340 },
  drakkar: { nome: 'Drakkar', desc: 'o grande navio-dragão, 12 remadores', k: 1.22, bancos: [-5.1, -3.8, -2.5, 1.8, 3.1, 4.4], casco: 150, v: 15.5, ouro: 720 },
};
export const ESTILO = { // cada reino tem o seu jeito de construir
  hrafnvik: { velas: ['#fff3da', '#8f2418'], marca: 'madeira da terra, preço camarada', preco: 0.85 },
  skogar: { velas: ['#efe6c4', '#2f5a34'], marca: 'casco leve de Skógarheim, mais veloz', v: 1.3 },
  vetrheim: { velas: ['#eef4f7', '#33587a'], marca: 'quilha quebra-gelo de Vetrheim, mais resistente', casco: 1.25 },
  galdrheim: { velas: ['#e9e2f4', '#4b356f'], marca: 'runas de Galdrheim no casco, leve e firme', v: 0.7, casco: 1.12 },
  eldmark: { velas: ['#f2c98a', '#a3341a'], marca: 'pregos de Eldmark, arcos melhores a bordo', arco: 1.3 },
};
const NOMES = { hrafnvik: ['Corvo do Mar', 'Asa Negra', 'Filho do Fiorde', 'Velho Harald'], skogar: ['Raposa das Ondas', 'Folha ao Vento', 'Cervo Branco', 'Raiz Funda'], vetrheim: ['Dente de Gelo', 'Lobo Mudo', 'Noite Longa', 'Osso de Ymir'], galdrheim: ['Lua Torta', 'Runa do Vento', 'Torre do Mar', 'Corvo Azul'], eldmark: ['Brasa Viva', 'Espada de Surt', 'Cinza Alta', 'Forja do Mar'] };
export function ficha(s) { const m = MODELOS[s.m], e = ESTILO[s.r] || ESTILO.hrafnvik; return { ...m, v: m.v + (e.v || 0), casco: Math.round(m.casco * (e.casco || 1)), arco: e.arco || 1, vagas: m.bancos.length * 2, estilo: e }; }
export function batizar(r, feitos) { const l = NOMES[r]; return l[feitos % l.length]; }
export function precoDe(m, r, mult = 1) { return Math.round(MODELOS[m].ouro * (ESTILO[r].preco || 1) * mult / 5) * 5; }

export function itensEstaleiro(M, reino, mult) { // lista do painel do marceneiro
  const b = M.bolsa, F = M.G.frota, L = [], por = (nome, desc, ouro, f, livre) => L.push({ nome, desc, ouro, f, livre }), N = F.navio, at = b.navios[b.navio];
  for (const [m, d] of Object.entries(MODELOS)) por(d.nome, `${d.desc}. ${ESTILO[reino].marca[0].toUpperCase() + ESTILO[reino].marca.slice(1)}`, -precoDe(m, reino, mult), () => { const s = { m, r: reino, nome: batizar(reino, b.navios.length), dano: 0 }; b.navios.push(s); b.navio = b.navios.length - 1; F.trocar(reino); M.comprouNavio(s, reino); });
  b.navios.forEach((s, i) => { if (i !== b.navio) por(`Levar o ${s.nome} ao píer`, `${MODELOS[s.m].nome}, ${ficha(s).vagas} remadores`, 0, () => { b.navio = i; F.trocar(reino); }, 'Usar'); });
  if (at) {
    if (N.casco < N.max - 1 || N.afundando) por(`Consertar o ${at.nome}`, `casco em ${Math.round(N.casco / N.max * 100)}%`, -Math.max(5, Math.round((N.max - N.casco) * 0.35)), () => { N.casco = N.max; });
    if (b.casco < 190) por('Reforçar o casco', 'vale para todos os seus navios', -(b.casco > 130 ? 150 : b.casco > 100 ? 110 : 70), () => { b.casco += 30; F.medidas(); N.casco = N.max; }); if (b.vela < 2) por('Vela maior', 'vale para todos os seus navios', b.vela ? -140 : -80, () => { b.vela++; F.medidas(); });
    if (b.navios.length > 1) por(`Vender o ${at.nome}`, 'o marceneiro paga metade', Math.round(MODELOS[at.m].ouro * 0.5), () => { b.ouro += Math.round(MODELOS[at.m].ouro * 0.5); b.navios.splice(b.navio, 1); b.navio = b.navios.length - 1; F.trocar(reino); });
  }
  return L;
}
