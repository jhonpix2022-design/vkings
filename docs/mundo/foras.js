// Fora-da-lei: ladrões, vândalos e matadores de aluguel. Gente de carne e osso, com os personagens do catálogo.
export const LADROES = ['viloes-07', 'viloes-28', 'viloes-29', 'viloes-04', 'viloes-24', 'viloes-22', 'guerreiras-18', 'arqueiros-14', 'arqueiros-25'], VANDALOS = ['viloes-06', 'viloes-18', 'viloes-11', 'viloes-26', 'viloes-02', 'guerreiros-19', 'guerreiros-25', 'guerreiras-23'], MATADORES = ['viloes-17', 'viloes-14', 'viloes-21', 'viloes-09', 'viloes-01', 'viloes-25', 'guerreiras-03', 'guerreiras-30'], FORAS = [...LADROES, ...VANDALOS, ...MATADORES];
// hp, dmg, sp: vida, força e corrida; esq: chance de escapar de um golpe leve; firme: chance de não perder o passo ao apanhar
export const TIPO = {
  ladrao: { nome: 'Ladrão', hp: 105, dmg: 12, sp: 4.9, tell: 0.6, esq: 0.24, firme: 0.15 },
  vandalo: { nome: 'Vândalo', hp: 145, dmg: 17, sp: 4, tell: 0.74, esq: 0, firme: 0.55 },
  matador: { nome: 'Matador de aluguel', hp: 205, dmg: 32, sp: 4.5, tell: 0.56, esq: 0.28, firme: 0.4, costas: 1.35 },
};
export const CRESCE = { hp: [1, 1.1, 1.17, 1.28], dmg: [1, 1.17, 1.33, 1.5] }; // vida e força de bandidos e piratas com 0, 1, 2 e 3 fogueiras acesas
const MISTO = [...LADROES, ...VANDALOS]; const DE = new Map([...LADROES.map((i) => [i, 'ladrao']), ...VANDALOS.map((i) => [i, 'vandalo']), ...MATADORES.map((i) => [i, 'matador'])]);
export const tipoDe = (id, kind) => DE.get(id) || (kind === 'warrior' ? 'matador' : 'ladrao');
const conta = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h ^ (h >>> 13)) >>> 0; };
export const quem = (kind, chave) => { const m = /^(p\d|r)_?(\d)$/.exec(chave); if (m) { const L = kind === 'warrior' ? MATADORES : MISTO; return L[(conta(m[1]) + +m[2] * (kind === 'warrior' ? 3 : 5)) % L.length]; } /* no mesmo acampamento ninguém repete o rosto */ const h = conta(chave), L = kind === 'warrior' ? MATADORES : h % 5 < 3 ? LADROES : VANDALOS; return L[(h >>> 4) % L.length]; };
// a mesma etiqueta dá a mesma pessoa no jogo de todo mundo
export function fora(G, kind, chave) { const M = G.mundo, id = quem(kind, chave); return M?.fab && G.elenco?.sis.corpoDe(id) ? { ...G.models, fabrica: { ...G.models.fabrica, [kind]: M.fab(id) } } : G.models; }
export const FALAS = {
  ladrao: ['Passa a bolsa e ninguém se machuca!', 'Que bolsa gorda. Eu carrego para você.', 'Quietinho. É só o ouro.'],
  vandalo: ['Hoje alguma coisa vai quebrar!', 'Olha só! Um brinquedo novo!', 'Queima tudo! Quebra tudo!'],
  matador: ['Pagaram bem pela sua cabeça.', 'Nada pessoal. É trabalho.', 'Já recebi a metade. A outra é com você no chão.'],
  roubou: ['Obrigado pela contribuição!', 'Foi um prazer!', 'Corre atrás, gordo!'],
};
