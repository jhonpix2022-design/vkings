// Golpes de cada tipo de arma e o jeito de lutar de cada inimigo.
const M1 = '1H_Melee_Attack_', M2 = '2H_Melee_Attack_';
// n: animação, hit: quando acerta, end: quando solta, sp: ritmo, dmg: força, arco: abertura, alc: alcance a mais, st: fôlego, area: onda no chão
export const GOLPES = {
  machado: [{ n: M1 + 'Slice_Diagonal', hit: 0.38, end: 0.72, sp: 1.55, dmg: 1 }, { n: M1 + 'Slice_Horizontal', hit: 0.38, end: 0.72, sp: 1.6, dmg: 1.1 }, { n: M1 + 'Chop', hit: 0.42, end: 0.86, sp: 1.35, dmg: 1.9, arco: 0.8 }],
  espada: [{ n: M1 + 'Slice_Diagonal', hit: 0.36, end: 0.66, sp: 1.6, dmg: 0.95, arco: 1.25, st: 11 }, { n: M1 + 'Slice_Horizontal', hit: 0.32, end: 0.66, sp: 1.6, dmg: 0.95, arco: 1.6, st: 11 }, { n: M1 + 'Stab', hit: 0.45, end: 0.72, sp: 2.2, dmg: 2, arco: 0.62, alc: 0.5, st: 13 }],
  faca: [{ n: M1 + 'Stab', hit: 0.44, end: 0.64, sp: 2.5, dmg: 0.85, arco: 0.95, alc: -0.35, st: 7 }, { n: M1 + 'Slice_Diagonal', hit: 0.38, end: 0.62, sp: 1.65, dmg: 0.9, arco: 1.2, alc: -0.35, st: 7 }, { n: M1 + 'Stab', hit: 0.44, end: 0.68, sp: 2.4, dmg: 1.7, arco: 0.95, alc: -0.2, st: 9 }],
  martelo: [{ n: M1 + 'Chop', hit: 0.44, end: 0.78, sp: 1.35, dmg: 1.15, arco: 0.95, st: 15 }, { n: M1 + 'Slice_Horizontal', hit: 0.38, end: 0.74, sp: 1.4, dmg: 1.15, st: 15 }, { n: M2 + 'Chop', hit: 0.46, end: 0.8, sp: 1.65, dmg: 2, arco: 0.95, st: 18, area: 2.9 }],
  lanca: [{ n: M1 + 'Stab', hit: 0.45, end: 0.7, sp: 2.1, dmg: 1, arco: 0.55, st: 11 }, { n: M2 + 'Stab', hit: 0.45, end: 0.7, sp: 2.1, dmg: 1.1, arco: 0.55, st: 11 }, { n: M2 + 'Slice', hit: 0.4, end: 0.78, sp: 1.35, dmg: 1.7, arco: 1.9, st: 15 }],
};
export const golpes = (A) => GOLPES[A?.tipo] || GOLPES.machado;
// quanto cada arma castiga um escudo erguido
export const QUEBRA = { machado: 1.6, martelo: 2.3, espada: 1, lanca: 0.9, faca: 0.5 };
export const GUARDA = 80;
// inimigos: golpes, alcance e aviso conforme a arma que carregam
export const ESTILO = {
  machado: { L: [M1 + 'Chop', M1 + 'Slice_Diagonal'] },
  espada: { L: [M1 + 'Slice_Diagonal', M1 + 'Slice_Horizontal', M1 + 'Stab'], tell: 0.92 },
  lanca: { L: [M1 + 'Stab', M1 + 'Stab', M2 + 'Slice'], alc: 0.95, tell: 1.12 },
  arco: { L: [M1 + 'Slice_Diagonal'], perto: 1 },
  faca: { L: [M1 + 'Stab', M1 + 'Slice_Diagonal', M1 + 'Stab'], alc: -0.2, tell: 0.9 },
};
export const CLIPES_LUTA = [M1 + 'Stab', M2 + 'Slice', M2 + 'Stab', M2 + 'Chop'], CLIPES_INIMIGO = [M1 + 'Stab', M2 + 'Slice', 'Blocking', 'Block_Hit', 'G_ArcoPuxa', 'G_ArcoSolta', 'Spellcast_Raise', 'Throw', 'G_ParadoArma', 'G_AndaArma', 'G_CorreArma', 'G_Rendido'];
export const ARQUEIROS = ['viloes-10', 'viloes-25'], LANCEIROS = ['guerreiros-18'];
