// O que se diz à porta e dentro das casas.
export const PORTA = {
  quem: ['Quem é? Não conheço essa voz.', 'Já vou... Quem bate?', 'Se for cobrança, ninguém mora aqui.'],
  conhece: ['Ah, é você. O que deseja?', 'Conheço esse jeito de bater. Diga.'],
  noite: ['A esta hora? O que foi?', 'Fale baixo, a rua inteira está dormindo. Quem é?'],
  odio: ['Você? Na minha porta?', 'Vá embora antes que eu chame a guarda.'],
  denovo: ['Eu já disse que não.', 'Você outra vez? A resposta é a mesma.'],
  peco: ['Posso entrar um pouco?', 'A noite está fria. Posso me sentar perto do fogo?', 'Venho em paz. Posso entrar?'],
  sim: ['Está bem. Limpe as botas.', 'Entre, entre. O frio está entrando junto.', 'A porta está aberta. O fogo também.'],
  nao: ['Não. Mal conheço você.', 'Hoje não. Converse comigo na praça primeiro.', 'Minha casa, minha tranca. Não.'],
};
export const DENTRO = {
  novo: ['Fique à vontade. Só não mexa no baú.', 'Sente-se. A sopa ainda está quente.', 'Cuidado com a viga. Todo mundo bate a cabeça nela.'],
  amigo: ['Você nem precisa bater, sabe disso.', 'Que bom! Puxe um banco.', 'Guardei um lugar perto do fogo.'],
  geral: ['Esta casa foi do meu avô. O rangido também.', 'O fogo não apaga desde o inverno.', 'Se ouvir passos lá em cima, é o vento. Eu acho.', 'Leia o que quiser da estante. Só devolva no lugar.'],
};
export const EXPULSA = {
  golpe: ['Na minha própria casa! Guardas! Guardas!', 'Fora! Fora daqui! Guardas!'], insulto: ['Chega. A porta é ali.', 'Ninguém fala assim debaixo do meu teto. Saia.'],
  arrombou: ['Minha porta! Guardas! Socorro!', 'Quem deixou você entrar? Guardas!'], ladrao: ['Tire as mãos do meu baú! Ladrão!', 'Ladrão! Peguem! Guardas!'],
};
export const LOJA = {
  livros: { id: 'npcs-13', nome: 'Sigfast', nt: 'Sigfast, guardião dos livros', sx: 'm', ola: ['Bem-vindo à Casa dos Livros. Fale baixo, alguns deles dormem.', 'Pegue o que quiser. O que não quiser também tem algo a dizer.'], dica: 'Leia nas estantes ou fale com o guardião' },
  botica: { id: 'npcs-22', nome: 'Alfhild', nt: 'Alfhild, mestra dos frascos', sx: 'f', ola: ['Não cheire nada antes de perguntar.', 'Entre. O verde borbulhando é normal. O azul, não.'], dica: 'Fale com a boticária para comprar elixires' },
  velas: { id: 'npcs-17', nome: 'Runolf', nt: 'Runolf, gravador de runas', sx: 'm', ola: ['Toda runa é uma promessa. Qual é a sua?', 'As velas acendem sozinhas. Quase sempre.'], dica: 'Runas para a lâmina e a sua sorte' },
  estalagem: { id: 'npcs-12', nome: 'Hallgerd', nt: 'Hallgerd, dona da estalagem', sx: 'f', ola: ['Sente onde couber! Tem cidra, tem sopa e tem fofoca.', 'Quarto, comida ou as duas coisas?'], dica: 'Durma, beba e escute as mesas' },
};
export const SORTE = ['Vejo água, uma vela e alguém esperando por você no porto.', 'Uma amizade vale mais que o próximo baú. As velas foram claras.', 'Cuidado com quem sorri antes de você chegar.', 'Você vai cair e vai se levantar. Nesta ordem, felizmente.', 'A torre mais alta sabe o seu nome.'];
export const MORA = { m: ['tecelão', 'entalhador', 'relojoeiro de sol', 'copista', 'criador de corvos', 'carpinteiro'], f: ['tecelã', 'bordadeira', 'criadora de corvos', 'copista', 'moleira', 'entalhadora'] };
export const NOMES = { m: ['Asmund', 'Bersi', 'Dagfinn', 'Eyvind', 'Finnbogi', 'Grimkel', 'Havard', 'Ketil', 'Ofeig', 'Sverting', 'Thorgils', 'Ulfar'], f: ['Asdis', 'Bergljot', 'Dalla', 'Gudny', 'Hildigunn', 'Jorunn', 'Ragna', 'Solveig', 'Thordis', 'Vigdis', 'Yrsa', 'Alof'] };
export const LIVROS = [
  ['A Mulher da Torre', 'Antes da cidade havia uma torre, e nela uma mulher que lia as estrelas.', 'Toda noite ela escrevia uma runa numa pedra e jogava a pedra pela janela.', 'Foi com essas pedras que calçaram as ruas. Por isso elas sabem o caminho.'],
  ['Tratado das Portas', 'Uma porta aberta à força nunca mais fecha direito.', 'Uma porta aberta pela amizade nunca mais fecha por inteiro.'],
  ['O Corvo Azul', 'O corvo pediu tinta ao céu para não ser confundido com a noite.', 'O céu cobrou uma canção. O corvo ainda está pagando.'],
  ['Remédios para o Mar', 'Contra enjoo, olhe a linha do horizonte.', 'Contra piratas, olhe para trás.', 'Contra saudade não se conhece remédio, mas sopa ajuda.'],
  ['Dos Três Fogos', 'Os antigos acenderam três fogos para que os ladrões soubessem que a casa tinha dono.', 'Quem apaga um fogo empresta a casa. Quem acende, toma de volta.'],
  ['Mapa das Ruas Tortas', 'Se você se perder, vire à esquerda até ouvir água.', 'A fonte fica no meio de tudo. Sempre ficou, mesmo quando mudou de lugar.'],
  ['Os Navios e Seus Nomes', 'Nunca dê a um navio o nome de quem ficou em terra.', 'Ele vai querer voltar.'],
  ['Receita de Coragem', 'Uma medida de medo, inteira, sem descascar.', 'Ande com ela até a porta. Bata. Está pronto.'],
];
