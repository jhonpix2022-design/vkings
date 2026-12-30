// Falas do rei, dos negócios, das festas, da tripulação e das traições. Edite à vontade.
export const MAJESTADE = ['Majestade.', 'Salve, meu rei!', 'Que os deuses guardem o trono.', 'Vida longa!'], REI_ACENA = ['Levante. Como vai a família?', 'Bom te ver, amigo.', 'De pé, de pé.', 'Trabalho duro, hein? Obrigado.', 'Coma direito, está magro.'];
// o cidadão fala primeiro, o rei responde
export const AUDIENCIA = [
  ['Majestade, o vizinho mudou a cerca de lugar.', 'Quantos passos?', 'Dois. Por ano.', 'Então ele devolve dez e te dá uma cabra.'],
  ['Meu filho quer casar com a filha do curtidor.', 'E ela quer?', 'Ela já escolheu o vestido.', 'Então por que veio pedir a mim? Traga hidromel!'],
  ['O telhado da minha mãe caiu com o vento.', 'Leve três homens e madeira do estaleiro.', 'Não tenho como pagar.', 'Pague com sopa. A dela é a melhor do reino.'],
  ['Peço justiça. Roubaram minha rede.', 'Sabe quem foi?', 'Sei. Mas ele tem cinco filhos.', 'Dê a ele metade do peixe. E eu te dou uma rede nova.'],
  ['Quero ir ao mar, majestade. Cansei da terra.', 'Já remou?', 'Já vomitei, senhor.', 'É assim que começa. Fale com o mestre do estaleiro.'],
  ['A colheita foi boa. Trouxe a parte do trono.', 'Fique com um terço. O inverno é longo.', 'Os deuses te paguem!'],
  ['Majestade, sonhei com um corvo no seu ombro.', 'E o que ele dizia?', 'Que alguém perto sorri demais.', 'Hm. Obrigado. Vou contar os sorrisos.'],
];
export const CONSELHO = [['O que se diz nas ruas?', 'Que o povo come bem, majestade.', 'E o que não se diz?', 'Isso eu ainda estou apurando.'], ['Quantos navios temos no mar?', 'Quatro. Um atrasado.', 'Mande acender o farol esta noite.'], ['Ande comigo. As paredes escutam.', 'O povo gosta de vê-lo na rua.', 'E eu gosto do cheiro do pão.']];
// o rei fala primeiro, quem atende responde
export const VISITA = {
  taberna: [['Sirva uma para cada mesa. O trono paga.', 'Todas as mesas, majestade?', 'Todas. Menos a do meu cunhado.'], ['Quem anda bebendo demais?', 'Posso responder amanhã?', 'Já respondeu.']],
  ferraria: [['Mostre a lâmina nova.', 'Cuidado, majestade, ela morde.', 'Bom ferro. Faça mais dez.'], ['Quantas pontas de lança até a lua cheia?', 'Cinquenta, se o carvão chegar.', 'O carvão vai chegar.']],
  padaria: [['Senti o cheiro lá do trono.', 'Este saiu agora, majestade.', 'Guarde dois. A guarda não precisa saber.'], ['Falta farinha?', 'Para dez dias.', 'Mando trazer mais. Ninguém aqui dorme com fome.']],
  curtume: [['Preciso de botas para a guarda.', 'Trinta pares?', 'Trinta. E um pequeno, para o meu neto.']],
  cura: [['Como estão os doentes?', 'Dois de pé, um teimoso.', 'Diga ao teimoso que é ordem do rei.']],
  peixaria: [['O mar foi generoso?', 'Foi, majestade. As velas negras, não.', 'Vou cuidar das velas negras.']],
  estaleiro: [['Quando esta beleza toca a água?', 'Antes da neve, se ninguém apressar.', 'Não vou apressar. Vou só olhar todo dia.'], ['Carvalho ou pinho?', 'Carvalho na quilha. Sempre.', 'Meu pai dizia o mesmo.']],
  geral: [['Está tudo bem por aqui?', 'Agora está, majestade.', 'Se faltar algo, a porta está aberta.'], ['Como vai o negócio?', 'Cansado e feliz, meu rei.', 'É assim que se constrói um reino.']],
};
// o freguês fala primeiro
export const BALCAO = {
  taberna: [['Outra caneca.', 'E a conta da semana passada?', 'Que semana?', 'Beba água.'], ['Quem é aquele no canto?', 'Procura navio para remar.', 'Boa sorte a quem levar.']],
  ferraria: [['Conserta isto?', 'Isto era o quê?', 'Uma enxada.', 'Volte amanhã com menos raiva.']],
  padaria: [['Dois pães.', 'Só tem um.', 'Então um, e um pedido de desculpa.', 'Leve o pão.']],
  curtume: [['Esse couro fede.', 'Esse couro é novo.', 'Então o que fede?', 'Prefiro não dizer.']],
  cura: [['Tome isto antes de dormir.', 'E se eu não dormir?', 'Aí tome de novo.']],
  peixaria: [['Está fresco?', 'Ainda me xingou hoje cedo.', 'Levo dois.']],
  estaleiro: [['Quanto por um barco pequeno?', 'Pequeno quanto?', 'Do tamanho do meu ouro.', 'Eu vendo remos também.']],
};
export const GRITO = ['Skál!', 'Mais hidromel!', 'Que noite!', 'Cante de novo!', 'Aos que estão no mar!', 'Skál! Skál!', 'Quem roubou minha caneca?'], GRITO_HEROI = ['A você, amigo! Skál!', 'Bebe com a gente!', 'Essa é por sua causa!', 'Conta de novo como foi!'];
export const FIM_FESTA = ['Basta! Amanhã tem trabalho. Hoje, durmam felizes!', 'Os deuses beberam conosco. Boa noite, meu povo!', 'Que ninguém esqueça este dia. Skál!'];
export const FESTA = {
  pedido: { t: 'Festa no reino', s: 'O rei celebra o pedido cumprido', fala: ['Meu povo! Eu pedi, e o mar me mandou alguém que cumpre.', '{heroi} fez por {reino} o que muitos juraram e poucos fizeram.', 'Hoje ninguém bebe água. Skál!'] },
  piratas: { t: 'Festa no reino', s: 'As velas negras foram ao fundo', fala: ['Olhem para o mar! Está limpo!', '{heroi} mandou as velas negras para o fundo.', 'Nossos barcos voltam para casa. Skál!'] },
  jarl: { t: 'O Jarl caiu', s: 'Hrafnvik inteira festeja', fala: ['Anos com medo daquele covil.', 'Hoje as crianças dormem no escuro e ninguém chora.', 'A {heroi}, que derrubou o senhor dos matadores! Skál!'] },
  traidor: { t: 'O trono resistiu', s: 'O reino festeja a queda do traidor', fala: ['Havia uma faca nas minhas costas, e ela sorria.', '{heroi} viu antes de mim.', 'Um rei vale os amigos que tem. Skál!'] },
  cerco: { t: 'O portão resistiu', s: 'O reino festeja quem o defendeu', fala: ['Eles vieram com fogo e voltaram sem nada!', '{heroi} estava lá quando a trombeta tocou.', 'Aos guardas, aos feridos e a quem não correu. Skál!'] },
  fera: { t: 'Festa no reino', s: 'A caçada foi grande', fala: ['Sintam o cheiro! Hoje tem carne para todos!', '{heroi} encarou o que uiva lá fora.', 'Comam até a mesa quebrar. Skál!'] },
  navio: { t: 'Navio novo na água', s: 'O reino festeja o lançamento', fala: ['Mais uma quilha beija o mar!', 'Que ela volte sempre mais pesada do que saiu.', 'Ao mestre do estaleiro e a {heroi}! Skál!'] },
  mortos: { t: 'Festa no reino', s: 'Menos bandidos nas estradas', fala: ['As estradas respiram de novo.', '{heroi} derrubou quem vivia da bolsa dos outros.', 'Bebam com a bolsa no lugar. Skál!'] },
  colheita: { t: 'Festa da colheita', s: 'Os celeiros de {reino} estão cheios', fala: ['Os celeiros estão cheios e os velhos, vivos.', 'Isso é tudo que um rei pode pedir.', 'Ao trabalho de vocês. Skál!'] },
  frota: { t: 'A frota voltou', s: 'Os navios de {reino} chegaram carregados', fala: ['Contei as velas três vezes. Voltaram todas!', 'Prata, sal e nenhuma viúva nova.', 'Abracem os seus. Skál!'] },
  casamento: { t: 'Casamento', s: 'Hoje duas famílias viram uma', fala: ['Ele pediu. Ela mandou ele esperar. Ele esperou.', 'Quem espera assim merece festa.', 'Aos noivos! Skál!'] },
};
// ---------- índole de cada um e confiança ----------
export const INDOLE = {
  leal: { t: 'fala pouco e cumpre', meta: 26, ambicao: 0, d: ['Se eu der a palavra, está dada.', 'Só abandonei um amigo na vida. Ele estava morto.'] },
  alegre: { t: 'ri de tudo', meta: 22, ambicao: 0.15, d: ['Navio triste afunda primeiro. Todo mundo sabe.', 'Eu canto mal, mas canto alto.'] },
  orgulhoso: { t: 'não esquece ofensa', meta: 32, ambicao: 0.35, d: ['Me respeite e terá meu braço. Me ofenda e terá minhas costas.', 'Meu avô foi jarl. Ninguém deixa eu esquecer.'] },
  medroso: { t: 'olha para os lados', meta: 34, ambicao: 0.3, d: ['Mar fundo me dá um nó. Mas passo fome me dá outro.', 'Eu fico... se ninguém estiver atirando fogo.'] },
  ambicioso: { t: 'conta suas moedas com os olhos', meta: 20, ambicao: 0.9, d: ['Ouro fala mais alto que juramento. Só estou sendo honesto.', 'Quanto você tira num navio pirata? Só curiosidade.'] },
};
export const CONVITE = {
  eu: ['Tenho um remo vazio. Quer vir?', 'Preciso de gente de confiança no navio. Você vem?'], sim: ['Achei que nunca ia pedir. Vou buscar minhas coisas.', 'Confio em você. Te encontro no cais.', 'Remo com você até a borda do mundo.'],
  pouco: ['Mal sei seu nome. Ninguém morre no mar com estranho.', 'Ainda não. Me deixe te conhecer melhor.', 'Você parece bom. Parecer não enche remo.'], quase: ['Estou quase dizendo sim. Quase.', 'Gosto de você. Me dê mais um motivo.'],
  odio: ['Com você? Prefiro nadar.', 'Depois do que você fez? Não.'], semNavio: ['Tripulação de quê? Compre um navio primeiro. Fale com o mestre do estaleiro.'], cheio: ['Não tem mais banco para sentar no seu navio.'], preso: ['Meu lugar é aqui. Mas agradeço, de verdade.'],
};
export const PRESENTE = { eu: ['Tome. É seu.', 'Achei que isto te ajudaria.'], sim: ['Para mim? Os deuses te paguem.', 'Não vou esquecer disso.', 'Você não precisava. Mas eu precisava.'], nao: ['Seu ouro não compra o que você quebrou.', 'Guarde. Ainda estou com raiva.'] };
export const FAVOR = {
  eu: ['Precisa de alguma coisa?', 'Posso ajudar em algo?'], nada: ['Hoje não, mas obrigado por perguntar.'],
  carne: ['Meus filhos estão comendo só mingau. Traria três porções de carne?', 'Três de carne! Hoje tem ensopado. Você é gente boa.'], pele: ['O frio entra pelas frestas. Uma pele qualquer já me salvava.', 'Quentinha... Obrigado. Não esqueço.'],
  recado: ['Leve um recado a {alvo}: diga que está perdoado. Eu não tenho coragem.', 'Falou com {alvo}? E sorriu? Você tirou uma pedra do meu peito.'], recadoAlvo: ['{de} mandou dizer que está tudo perdoado?', 'Faz um ano que espero ouvir isso. Obrigado por trazer.'], falta: ['Ainda estou esperando aquilo que combinamos.'],
};
// ---------- traições e reações ----------
export const LADRAO = { isca: ['Ei! Há quanto tempo! Me dá um abraço!', 'Tem algo na sua capa, deixa eu tirar.', 'Amigo! Preciso te contar uma coisa...'], corre: ['Nada pessoal!', 'Você nem ia sentir falta!'], pego: ['Está bem, está bem! Tome! Meu filho está com fome...', 'Não me bata! Eu devolvo!', 'Eu devia dinheiro. Gente ruim. Me perdoe.'], perdao: ['Você... me solta? Eu te devo a vida.'], preso: ['Eu mereço. Diga à minha mãe que viajei.'] };
export const AVISO = { ladrao: 'Cuidado com {alvo}. Anda de olho na sua bolsa.', piratas: 'Ouvi no cais: alguém vendeu a sua rota para as velas negras. Vá preparado.', trama: 'O conselheiro {alvo} anda se encontrando com gente armada à noite. O rei não sabe.', motim: '{alvo} anda falando mal de você para o resto da tripulação. Pague o que deve ou resolva isso.' };
export const MIMO = ['Guardei isto para você. Não discuta.', 'Você me ajudou quando ninguém ajudou. Tome.', 'Minha mãe mandou. Ela gosta de você mais do que de mim.'];
export const VINGANCA = ['Lembra de mim? Eu lembro de você.', 'Eu avisei que não ia esquecer. Peguem!', 'Agora você vai saber como dói.'];
export const TRAMA = {
  cochicho: [['A guarda da noite é nossa?', 'Quase toda.', 'Quase não serve.', 'Então mais ouro.'], ['Ele confia em você?', 'Como num irmão.', 'Coitado.', 'Baixe a voz.']],
  proposta: ['Ande comigo. E sorria, estão olhando.', 'O rei está velho e mole. Na próxima festa, a coroa troca de cabeça.', 'Só preciso que você olhe para o outro lado. Sessenta moedas agora, cento e cinquenta depois.'],
  aceita: ['Homem sensato. Na festa, não faça nada. É só o que peço.'], recusa: ['Pena. Então esta conversa nunca aconteceu. Se acontecer, você também deixa de acontecer.'],
  denuncia: ['Majestade, seu conselheiro quer a sua coroa.', 'Ouvi da boca dele. Vai ser na festa.'], cre: ['...Eu queria não acreditar. Mas em você eu acredito.', 'Guardas! Cerquem {alvo}!'], naoCre: ['É uma acusação grave, e eu mal conheço você. Ganhe o respeito do meu povo, ou traga quem confirme.'],
  golpe: ['Um brinde ao rei! O último!', 'A coroa é minha! Matem quem se mexer!'], pego: ['Mentiroso! Então que seja agora!', 'Vocês todos vão se ajoelhar!'], cai: ['Meu próprio... conselheiro...'], salvo: ['Você se pôs entre a faca e mim.', 'Peça o que quiser. O reino é seu amigo, e o rei também.'],
  coroado: ['Silêncio! O rei velho se foi. Agora vocês têm um que sabe mandar.', 'Quem não gostar, o mar é largo.'], cumplice: ['Cumpriu sua parte. Tome o seu ouro... e esqueça o meu rosto.'], queima: ['Você sabe demais. E quem trai um rei trai dois.', 'O rei novo mandou lembranças!'], desafio: ['Desça daí. Esse trono não é seu.'], aceitaDesafio: ['Guardas! Tragam a cabeça desse infeliz!'], volta: ['Achei que ia morrer escondido num celeiro.', 'Você me devolveu a coroa. E a fé nas pessoas, o que é mais difícil.'],
  povo: [['Você viu quem está no trono?', 'Fale baixo.', 'O rei velho perdoava dívida.', 'Este cobra até o vento.'], ['Dizem que o rei está vivo.', 'Escondido?', 'Ferido. Esperando alguém com coragem.']],
};
export const MOTIM = { grito: ['Chega! Este navio agora é nosso!', 'Você deve soldo a todos nós. Vamos cobrar!'], leal: ['Eu estou com você! Às armas!', 'Traidores! No meu banco não!'], fim: ['Pronto. Quem sobrou, sobrou por escolha.', 'Nunca confiei nele.'] };
export const DESERTA = '{nome} foi embora de noite', REMEMORA = { mar: ['Eu engoli meio oceano por sua causa.', 'Você me jogou aos tubarões. Eu nadei. Pense nisso.'], bateu: ['Eu ainda sinto aquele golpe.', 'Você me bateu. Não faça cara de amigo.'], presente: ['Ainda uso o que você me deu.', 'Você foi bom comigo. Eu lembro.'], favor: ['Se não fosse você, meus filhos teriam passado fome.', 'Conto a todos o que você fez por mim.'], roubou: ['Você me perdoou. Ninguém nunca tinha feito isso.'], prendeu: ['Passei frio naquela cela por sua causa.'], festa: ['Que festa aquela, hein?', 'Ainda estou com dor de cabeça da festa.'], provocou: ['Vai me insultar de novo?'] };
// boatos: o que dizem de você quando você não está por perto (ou acha que não está)
export const BOATO = {
  justica: [['Jogou {alvo} no mar. Eu vi.', 'E ninguém fez nada?', 'Traidor não tem amigo.', 'Tem tubarão.']], cruel: [['Jogou {alvo} no mar sem motivo.', 'Sem nenhum?', 'Rema calado quem quer chegar.']], salvou: [['Puxou {alvo} de volta da água.', 'Depois de tudo?', 'Depois de tudo.', 'Isso é coragem.']],
  bateu: [['Ouviu? O forasteiro bateu em {alvo}.', 'Por quê?', 'E precisa de motivo?', 'Vou ficar longe.']], provocou: [['O forasteiro xingou {alvo} na frente de todos.', 'Falta de mãe.', 'Ou de surra.']], presente: [['O forasteiro deu ouro a {alvo}. Do nada.', 'Do nada mesmo?', 'E ainda sorriu.', 'Talvez seja boa gente.']], favor: [['{alvo} contou que o forasteiro ajudou sem cobrar.', 'Ainda existe disso?', 'Parece que sim.']],
  piratas: [['Afundou um navio negro. Sozinho, dizem.', 'Ninguém afunda sozinho.', 'Com a tripulação, então.', 'Quero remar com esse.']], fera: [['Derrubou uma fera com o arco.', 'Eu vi a pele. Enorme.', 'Bom ter esse homem por perto.']], traidorSalvou: [['O forasteiro salvou o rei!', 'Eu estava lá. Atrás da mesa, mas estava.', 'Esse é amigo do reino.']], cumplice: [['Dizem que o forasteiro sabia do golpe.', 'E não fez nada?', 'Fez pior. Cobrou.']],
  exilou: [['{alvo} queria a coroa e ganhou um barco furado.', 'Só isso?', 'O forasteiro teve pena.', 'Eu teria tido menos.']], perdoou: [['Pegou {alvo} roubando e soltou.', 'Soltou? Que coração.', 'Ou que bobo.', 'Coração, eu acho.']], prendeu: [['Entregou {alvo} aos guardas.', 'Ladrão é ladrão.', 'Mas tinha fome...']], calote: [['Não pagou a tripulação, sabia?', 'Quem trabalha de graça é boi.', 'E boi não rema.']], pagou: [['Paga a tripulação em dia, esse aí.', 'Onde eu assino?', 'Fale com ele, ué.']], fugiuGolpe: [['Na hora do golpe, o forasteiro sumiu.', 'Correu?', 'Como uma lebre.']], rodada: [['Pagou bebida para a taberna inteira!', 'E eu estava em casa?!', 'Azar o seu.']], dispensou: [['Largou {alvo} no cais, sem mais.', 'Depois de tudo?', 'Depois de tudo.']],
};
export const NOVIDADE = ['Nada que valha uma caneca. Por enquanto.', 'Dizem que o próximo inverno chega de barco.', 'O estaleiro não para. Alguém está comprando navio.'];
