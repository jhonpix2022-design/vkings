// Tudo o que os moradores dizem. Edite à vontade: cada lista é sorteada sem repetir a última frase.
// {hora} vira "Bom dia", "Boa tarde" ou "Boa noite"; {rumo} e {dist} apontam a fogueira mais próxima; {mortos} é o total de bandidos abatidos.
export const SAUDA = {
  novo: ['{hora}, forasteiro.', 'Rosto novo em Hrafnvik. {hora}.', 'Hm. {hora}.', '{hora}. O mar te trouxe inteiro, é?'],
  amigo: ['{hora}, amigo!', 'Olha só quem voltou. {hora}!', 'Que os deuses te guardem.', 'É bom te ver de pé.'],
  frio: ['O que você quer?', 'Seja breve.', 'Ah. Você de novo.'],
  odio: ['Não tenho nada a dizer para você.', 'Fique longe de mim.', 'Eu não esqueci o que você fez.'],
  passagem: ['{hora}.', 'Vento frio hoje.', 'Cuidado lá fora.', 'Salve.', 'Que Thor te acompanhe.'],
  heroi: ['É ele! O que acendeu o fogo dos antigos!', 'A vila dorme melhor por sua causa.', 'Meus filhos brincam de ser você.'],
};
export const EU = { ola: ['{hora}.', 'Salve, {nome}.', '{hora}, {nome}.'], papo: ['Como andam as coisas?', 'Alguma novidade?', 'Me conte o que sabe.', 'E o trabalho?'], tchau: ['Até a volta.', 'Fique em paz.', 'Que os deuses te guardem.'], provoca: ['Está olhando o quê?', 'Sai da minha frente.', 'Você fede a peixe velho.', 'Já vi ladrão com cara melhor.'], calma: ['Falei sem pensar. Esqueça.', 'Não quero briga.', 'Me desculpe.'], pede: { cura: 'Tem algo para estas feridas?', bebida: 'Serve um gole de hidromel?', fio: 'Meu machado perdeu o fio.' } };
export const PROVOCADO = { 1: ['Como é que é?', 'Meça suas palavras.', 'O mar devia ter ficado com você.'], 2: ['Continue assim e eu chamo a guarda.', 'Está procurando encrenca?', 'Mais uma e você vai se arrepender.'], 3: ['Guardas! Tirem esse homem daqui!', 'Chega! Guardas!'] };
export const PERDOA = ['Está bem. Que não se repita.', 'Hm. Águas passadas.', 'Todo mundo tem um dia ruim.'], NAO_PERDOA = ['Desculpas não bastam.', 'Vai precisar de mais que isso.'];
export const TRANCO = ['Ei! Olhe por onde anda!', 'Cuidado!', 'Calma, homem!', 'Está com pressa?'], SUSTO = ['Guarda esse machado!', 'Está louco? Aqui tem criança!', 'Abaixa isso!', 'Pelos deuses!'], FUGA = ['Socorro!', 'Ele enlouqueceu!', 'Corram!', 'Guardas! Guardas!'], DOR = ['Aaah!', 'Meu braço!', 'Por quê?!'];
export const MORTOS = ['Ladrões! Ladrões na vila!', 'Bandidos! Para dentro, todos!', 'Peguem as crianças!'];
export const FERIDO = ['Você está sangrando. Procure a Eydis.', 'Pelos deuses, essa ferida...', 'Sente-se antes que caia.'];
export const GUARDA = { aviso: ['Largue o machado. Agora.', 'Mais um passo e eu te furo.', 'Parado aí!'], ataque: ['Você pediu por isso!', 'Pela vila!', 'Derrubem ele!'], fim: ['Da próxima vez eu não paro.', 'Suma da minha vista.'], solta: ['Vou ficar de olho em você.', 'Ande na linha.'], luta: ['Para trás! Eu seguro!', 'Larga essa bolsa!'] };
export const SERVICO = { cura: ['Fique quieto. Isto arde.', 'Musgo e mel. Vai fechar logo.'], bebida: ['O melhor da casa. Beba!', 'Este é por conta dos deuses.'], fio: ['Me dê aqui. Pronto, corta até vento.', 'Agora sim isso é um machado.'], espera: ['Ainda estou preparando mais. Volte daqui a pouco.', 'Calma, mal terminei o último.'] };
export const TIPO = { 'npcs-04': 'cura', 'npcs-28': 'cura', 'npcs-08': 'bebida', 'npcs-12': 'bebida', 'npcs-01': 'fio', 'npcs-07': 'loja' };
// conversa com o jogador, por ofício
export const OFICIO = {
  'npcs-01': ['Ferro bom canta. Escute... este aqui ainda está rouco.', 'Lâmina cega mata o dono. Traga o seu machado quando quiser.', 'Meu pai forjou a espada do Jarl. Hoje eu queria que não tivesse forjado.'],
  'npcs-02': ['A farinha está no fim. Sem estrada segura, não tem moinho.', 'Se sentir cheiro de pão, corra. Acaba antes do sol subir.'],
  'npcs-03': ['O mar anda quieto demais. Peixe sente encrenca antes da gente.', 'Paciência, amigo. O peixe grande espera você se distrair.', 'Já puxei uma bota com o pé dentro. Não pergunte de quem era.'],
  'npcs-04': ['Faca de matador vem com veneno. Lave antes que escureça.', 'Se estiver machucado, fale comigo antes de voltar para o mato.'],
  'npcs-05': ['Pinheiro se corta contando os anéis. Este tinha mais anos que o rei.', 'Não corto mais ao norte. As árvores de lá respondem.'],
  'npcs-06': ['Cada fio desta trama é um homem que saiu ao mar.', 'Rasgou a túnica de novo? Homem não sabe andar sem achar um espinho.'],
  'npcs-07': ['Prata, sal, peles! E para você, um preço de amigo. O mesmo dos outros.', 'Meu barco vem na lua nova. Se vier.', 'Compro qualquer coisa que o dono não esteja mais usando.'],
  'npcs-08': ['Um herói sóbrio é só um homem com medo. Peça um gole.', 'Escuto de tudo atrás das canecas. Ultimamente só escuto silêncio.'],
  'npcs-09': ['Reforcei a paliçada duas vezes este mês. Alguma coisa arranha ela à noite.'],
  'npcs-10': ['As ovelhas não querem ir para o pasto de cima. Bicho sabe.'],
  'npcs-12': ['Hidromel precisa de três luas. A gente bebe em três noites.'],
  'npcs-15': ['Aquele barco ainda flutua, viu? O que falta é coragem para voltar.', 'Vi tochas no covil do Jarl. Muitas. Remei a noite toda para longe.'],
  'npcs-19': ['Eu enterro. Os bandidos arranjam mais. Assim não há quem aguente.'],
  'npcs-21': ['Vou cantar a sua saga. Só falta saber se ela tem final feliz.', 'Um verso por bandido. Já estou em {mortos}.'],
  'npcs-22': ['Ensopado de cabra. Se achar um osso, fique com ele, dá sorte.'],
  'npcs-28': ['Raiz de angélica para a febre, artemísia para os sonhos. Para ladrão, só ferro.'],
  'npcs-29': ['Corri até o fiorde vizinho. Não sobrou ninguém para ler o recado.'],
  'npcs-30': ['Eu vi o Jarl Hrafnar ser expulso desta vila. Ele jurou voltar com gente paga.', 'Três fogos avisavam quando os homens dele desciam. Três. Alguém os apagou.'],
};
export const GERAL = ['Dizem que o frio está mais cedo este ano.', 'Enquanto a fogueira do centro arder, eu durmo.', 'Você viu como as gaivotas sumiram?', 'Meu irmão foi buscar lenha na semana passada. Ainda espero.', 'O sal subiu de preço. O mar está do lado de fora, cheio dele, e mesmo assim.', 'Dormi com um olho aberto. Agora ele não fecha.', 'Alguém devia consertar aquela porta. Eu digo isso faz seis anos.', 'Minha galinha botou dois ovos. Não conte ao imposto.', 'O rei passou por mim e disse bom dia. Era de tarde. Eu concordei.', 'Se achar uma luva de lã na praia, é minha. Se achar duas, uma é minha.', 'Tem dia em que o fiorde fica tão quieto que eu me escuto envelhecer.', 'Contei as estrelas até cansar. Deu cansaço.'];
export const RUMO = { nada: ['A fogueira rúnica mais perto fica {rumo}, a uns {dist} passos.', 'Siga a estrada {rumo}. O fogo dos antigos está apagado lá, a {dist} passos.'], jarl: ['As três fogueiras ardem. Agora o Jarl sabe que viemos, lá no norte.', 'Vá até o covil antes que ele venha até nós.'], fim: ['O Jarl caiu de vez. Beba, descanse, você merece.', 'Hoje é a primeira noite sem barulho em anos.', 'Sem o Jarl, o povo já briga por causa de cerca. Isso é paz.', 'Ainda há velas negras no mar. Mas agora elas é que olham para trás.', 'Você podia descansar. Não vai, eu vejo na cara.', 'Os outros reinos também têm gente precisando. O píer é logo ali.'], um: ['Vi a luz da fogueira daqui! Você acendeu mesmo!', 'Desde que aquele fogo voltou, o vento mudou.'] };
// conversas entre moradores: as falas alternam entre quem está na roda
export const PAPOS = [
  ['Ouviu os passos ontem à noite?', 'Eram os cachorros.', 'Os cachorros estavam debaixo da minha cama.', 'Então não me conte mais nada.'], ['Seu telhado está pingando.', 'É a chuva.', 'Não está chovendo.', 'Então não olhe para cima.'], ['Quem ensinou você a remar?', 'Meu tio.', 'E onde ele está?', 'Ainda dando a volta.'], ['Troquei a vaca por uma harpa.', 'E sabe tocar?', 'A vaca também não sabia.'], ['O pão está duro.', 'É de ontem.', 'Ontem também estava.', 'Era de anteontem.'], ['Vou parar de beber.', 'Quando?', 'Quando acabar.'], ['Sua filha cresceu.', 'Cresceu.', 'E o meu filho gosta dela.', 'Ela também cresceu do juízo.'], ['Você acredita em troll?', 'Não.', 'E aquele barulho no poço?', 'É por isso que eu não acredito.'], ['A Unnur leu a minha mão.', 'E o que viu?', 'Sujeira.'],
  ['Você me deve duas peles.', 'Uma pele e um favor.', 'O favor foi péssimo.', 'A pele também vai ser.'],
  ['Sonhei com o barco do meu pai.', 'Ele chegava ou partia?', 'Partia. Sempre parte.', 'Venha comer alguma coisa.'],
  ['O telhado está pingando de novo.', 'Eu falei para usar mais palha.', 'Você falou para usar menos!', 'Falei para usar direito.'],
  ['Quanto quer por aquela cabra?', 'Ela não está à venda.', 'Ela comeu a minha camisa.', 'Então agora vale mais.'],
  ['Meu menino quer ser guerreiro.', 'O meu também queria.', 'E mudou de ideia?', 'Viu um matador de aluguel. Agora quer ser padeiro.'],
  ['O inverno vem duro.', 'Você diz isso todo ano.', 'E todo ano eu acerto.'],
  ['O forasteiro acha que dá conta.', 'Todos acharam.', 'Este ainda está vivo.', 'É cedo.'],
];
export const PAPOS_FOGO = [['Você viu? O fogo dos antigos acendeu!', 'Minha avó dizia que ele voltaria.', 'Sua avó dizia muita coisa.', 'E desta vez acertou.'], ['Quantos ele já derrubou?', 'Contaram {mortos}.', 'Alguém ofereça uma bebida a esse homem.']];
export const PAPOS_FIM = [['Acabou mesmo?', 'O covil está em silêncio.', 'Então hoje a gente canta.', 'Você não. Por favor.'], ['Vou consertar o barco.', 'Para ir aonde?', 'A lugar nenhum. É só que agora eu posso.']];
export const SAGA = ['Escutem! Três fogos os antigos acenderam...', 'E o Jarl, de coroa partida, foi posto para fora da vila.', 'Mas quem tem ouro e rancor compra as facas dos outros!', 'Do mar veio um homem com um machado e nenhum juízo.', 'E o resto... o resto ele ainda está escrevendo.'];
