// O que se diz quando alguém não volta: a procura, a notícia e o enterro. {m} é quem morreu, {p} o parentesco.
export const FALTA = { m: ['filho', 'irmão', 'sobrinho'], f: ['filha', 'irmã', 'sobrinha'] };
export const PROCURA = ['Você viu {m}? Saiu e não voltou. É [meu|minha] {p}.', '{m} não dorme em casa faz dias. [Meu|Minha] {p}. Se passar pela mata, olhe por mim.', 'Ninguém sabe de {m}, [meu|minha] {p}. Eu só quero saber onde procurar.'];
export const PISTA = ['A última vez que viram {m} foi {rumo} daqui, a uns {dist} passos.', 'Um pastor viu {m} indo {rumo}. Uns {dist} passos, disse ele.'];
export const CONTEI = ['Achei {m}. Sinto muito.', 'Sei onde está {m}. Não é notícia boa.'];
export const OUVIU = ['Então é verdade. Eu já sabia, e não queria saber. Vou buscar [meu|minha] {p}.', 'Pelos deuses... Me diga o caminho. {m} não fica [sozinho|sozinha] no frio.'];
export const DESCONFIA = ['E como você sabe onde está o corpo? Suma da minha frente. Eu vou buscar.', 'Sangue na sua roupa, notícia na sua boca. Eu não esqueço seu rosto.'];
export const ACHOU = [ // conforme o estado do corpo
  ['{m}! Não... ainda está com o rosto quente do sol.', 'Achei você. Achei. Pode descansar agora.'],
  ['Está [frio|fria]. Tão [frio|fria]. Vamos para a terra, {m}.', 'Quantas noites você passou aqui, {m}?'],
  ['Não olhem. Lembrem de {m} como era.', 'Os corvos chegaram antes de mim. Perdão, {m}.'],
  ['Só a roupa me diz que é {m}. Eu costurei essa barra.', 'Demorei demais. Perdão, {m}. Demorei demais.'],
  ['Sobrou osso e pano. Mas é {m}, e vai ter pedra e nome.', 'Tanto tempo procurando. E era só isto que faltava achar.'] ];
export const ADEUS = ['Que as Valquírias já tenham passado por aqui. Beba por nós, {m}.', 'Terra leve, {m}. Guarde um lugar no banco.', 'Morto sem enterro não descansa. Agora você descansa, {m}.'];
export const GRATO = ['Você me deu um lugar para chorar. Tome, não é pagamento. É respeito.', 'Sem você eu ia procurar até o inverno. Os deuses te guardem.'];
export const ENTERREI = ['Eu enterrei {m}. Tem pedra e tem nome.', 'Dei terra a {m}. Está em paz.'], SOUBE = ['Você fez o que era meu dever. Nunca vou esquecer.', 'Com as próprias mãos? Então você é da família agora.'];
export const NOMES = { m: ['Asgeir', 'Bersi', 'Dag', 'Egil', 'Finn', 'Grim', 'Hallvard', 'Ivar', 'Jorund', 'Ketil', 'Orm', 'Rolf', 'Skapti', 'Thorgil', 'Ubbe', 'Yngvar'], f: ['Asa', 'Bera', 'Dalla', 'Gyda', 'Hild', 'Inga', 'Jorunn', 'Ragna', 'Signy', 'Thora', 'Unn', 'Vigdis'] };
export const ESTADO = ['ainda quente', 'já frio', 'em decomposição', 'quase só osso', 'só a ossada'];
