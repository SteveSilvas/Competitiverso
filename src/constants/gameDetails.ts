/**
 * Texto de apoio da modal de detalhes de cada jogo: como funciona, regras
 * principais e links externos para quem quiser se aprofundar.
 */

export interface GameLink {
	label: string;
	url: string;
}

export interface GameDetails {
	about: string;
	rules: string[];
	links: GameLink[];
}

export const GAME_DETAILS: Record<string, GameDetails> = {
	ludo: {
		about:
			'Cada jogador tem quatro peões que saem da base e dão a volta no tabuleiro até o centro. O dado decide quantas casas andar, e cada peão adversário encontrado pelo caminho volta para a base.',
		rules: [
			'Tire 6 no dado para colocar um peão na pista e jogue de novo.',
			'Ande o número sorteado e avance sempre no sentido da pista.',
			'Cair na casa de um adversário devolve o peão dele para a base.',
			'Depois da volta, o peão entra no corredor da sua cor e precisa do número exato para chegar ao centro.',
			'Vence quem levar os quatro peões até o centro.',
			'No app Android, o botão 📶 Online conecta de dois a quatro celulares por Bluetooth e o anfitrião rola o dado para todos.',
		],
		links: [{ label: 'Ludo na Wikipédia', url: 'https://pt.wikipedia.org/wiki/Ludo' }],
	},
	domino: {
		about:
			'As 28 peças do jogo (de 0-0 a 6-6) são divididas entre os jogadores, que encaixam suas peças nas duas pontas da mesa combinando os números.',
		rules: [
			'Quem tem a maior carreta (peça dupla) começa a partida.',
			'Encaixe uma peça em uma das pontas, combinando o número.',
			'Sem peça que sirva, compre no monte; sem monte, passe a vez.',
			'Quando ninguém tem peça, o jogo fecha e conta-se os pontos da mão.',
			'Vence quem baixar todas as peças ou, no fechamento, quem tiver menos pontos.',
			'No app Android, o botão 📶 Online conecta de dois a quatro celulares por Bluetooth; no dominó em dupla, D0+D2 jogam contra D1+D3 e cada um vê só a própria mão.',
		],
		links: [{ label: 'Dominó na Wikipédia', url: 'https://pt.wikipedia.org/wiki/Domin%C3%B3' }],
	},
	damas: {
		about:
			'Peças avançam apenas na diagonal e capturam saltando sobre a peça adversária. Quem chega à última fileira vira dama e passa a andar também para trás.',
		rules: [
			'Ande uma casa na diagonal, sempre para frente.',
			'Capture saltando sobre a peça adversária para a casa vazia logo atrás dela.',
			'Chegando à última fileira, a peça é promovida a dama.',
			'Vence quem capturar todas as peças do adversário ou deixá-lo sem jogadas.',
			'No app Android, o botão 📶 Online conecta dois celulares por Bluetooth e cada um joga no próprio aparelho.',
		],
		links: [
			{ label: 'Damas na Wikipédia', url: 'https://pt.wikipedia.org/wiki/Damas' },
			{ label: 'Federação Mundial de Damas (FMJD)', url: 'https://www.fmjd.org/' },
		],
	},
	'jogo-da-velha': {
		about:
			'Nove casas, dois símbolos e uma regra simples: quem alinhar três primeiro ganha. A graça está em atacar e bloquear ao mesmo tempo.',
		rules: [
			'Você joga com X e o bot com O, alternando as jogadas.',
			'Marque uma casa vazia por vez.',
			'Vence quem completar uma linha, coluna ou diagonal.',
			'Se as nove casas forem preenchidas sem linha, a partida empata.',
			'No app Android, o botão 📶 Online conecta dois celulares por Bluetooth: o anfitrião joga com X e o convidado com O.',
		],
		links: [{ label: 'Jogo da velha na Wikipédia', url: 'https://pt.wikipedia.org/wiki/Jogo_da_velha' }],
	},
	'batalha-naval': {
		about:
			'Cada lado esconde uma frota em um tabuleiro 8x8 e tenta afundar a do outro disparando coordenadas. Você só descobre o que existe em uma casa depois de atirar nela.',
		rules: [
			'Posicione seus navios no tabuleiro 8x8 antes de começar.',
			'A cada turno, dispare em uma coordenada (letra da coluna + número da linha).',
			'Água, acerto e navio afundado ficam marcados no tabuleiro.',
			'Vence quem afundar toda a frota adversária primeiro.',
			'No app Android, o botão 📶 Online conecta dois celulares por Bluetooth e cada um esconde a própria frota no seu aparelho.',
		],
		links: [
			{ label: 'Batalha naval na Wikipédia', url: 'https://pt.wikipedia.org/wiki/Batalha_naval_(jogo)' },
		],
	},
	xadrez: {
		about:
			'O duelo de 64 casas: cada peça tem um movimento próprio e o objetivo é dar xeque-mate no rei adversário. Aqui a partida é contra o relógio do bot.',
		rules: [
			'As brancas começam e os lados alternam uma jogada por vez.',
			'Cada peça tem seu movimento: peão, cavalo, bispo, torre, dama e rei.',
			'Não é permitido deixar o próprio rei em xeque.',
			'Vence quem der xeque-mate; afogamento, repetição e material insuficiente empatam.',
			'No app Android, o botão 📶 Online conecta dois celulares por Bluetooth: o anfitrião joga com as brancas e o convidado com as pretas.',
		],
		links: [
			{ label: 'Xadrez na Wikipédia', url: 'https://pt.wikipedia.org/wiki/Xadrez' },
			{ label: 'Regras oficiais da FIDE', url: 'https://www.fide.com/' },
		],
	},
	pife: {
		about:
			'Cada jogador recebe nove cartas e precisa montar três combinações. Na sua vez você compra uma carta e descarta outra, tentando bater antes do adversário.',
		rules: [
			'Comece com nove cartas e compre do monte ou pegue a carta do descarte.',
			'Descarte uma carta para encerrar a sua vez.',
			'Monte três combos: trincas de mesmo valor ou sequências de três ou mais cartas do mesmo naipe.',
			'Bata primeiro, mostrando as três combinações, para vencer a rodada.',
			'No app Android, o botão 📶 Online conecta de dois a quatro celulares por Bluetooth; cada um vê só a própria mão e a contagem dos outros.',
		],
		links: [{ label: 'Pife na Wikipédia', url: 'https://pt.wikipedia.org/wiki/Pife' }],
	},
	tranca: {
		about:
			'A canastra com dois baralhos: cada jogador recebe 11 cartas e tenta baixar sequências do mesmo naipe, pegar o lixo do adversário e bater primeiro. O morto e a tranca dão o tempero da mesa.',
		rules: [
			'Cada jogador começa com 11 cartas; os vermelhos 3 saem da mão e valem 100 pontos cada.',
			'Na sua vez, compre do monte, pegue todo o lixo ou o seu morto.',
			'Baixe jogos de 3+ cartas seguidas do mesmo naipe, com no máximo 1 curinga (2 ou coringa).',
			'Acrescente cartas aos seus jogos e descarte uma carta para encerrar a vez.',
			'7+ cartas formam canastra: limpa vale 200 pontos e com curinga, 100.',
			'O 3 preto tranca o lixo, e um curinga no topo também fecha a pilha.',
			'Pegue o morto (11 cartas) depois de baixar a primeira canastra.',
			'Bata primeiro, com pelo menos uma canastra, para vencer a mão.',
			'No app Android, o botão 📶 Online conecta dois celulares por Bluetooth e cada um vê só a própria mão.',
		],
		links: [
			{ label: 'Buraco na Wikipédia', url: 'https://pt.wikipedia.org/wiki/Buraco' },
			{ label: 'Jogos de cartas — Wikilivros', url: 'https://pt.wikibooks.org/wiki/Jogos_de_cartas' },
		],
	},
	truco: {
		about:
			'Truco mineiro com baralho de 40 cartas: três cartas na mão, uma vaza por vez e a manilha fixa no 4. Quem fizer duas das três vazas leva a mão e os pontos da aposta. No quartetos, T0+T2 jogam contra T1+T3.',
		rules: [
			'Cada mão distribui três cartas e vale 1 ponto.',
			'A manilha é o 4, na ordem paus, copas, espadas e ouros.',
			'Vence a vaza a carta mais forte na mesa; duas vazas ganham a mão.',
			'Pedir truco sobe a aposta para 3, 6, 9 ou 12 — o adversário aceita ou corre.',
			'A partida vai até 12 pontos.',
			'No app Android, o botão 📶 Online conecta dois ou quatro celulares por Bluetooth; no quartetos, T0+T2 jogam contra T1+T3 e cada um vê só a própria mão.',
		],
		links: [
			{ label: 'Truco na Wikipédia', url: 'https://pt.wikipedia.org/wiki/Truco' },
			{ label: 'Truco no Wikilivros', url: 'https://pt.wikibooks.org/wiki/Jogos_de_cartas/Truco' },
		],
	},
	'cartas-e-cores': {
		about:
			'Cada jogador começa com sete cartas e precisa se livrar de todas antes do adversário. A mesa dita a regra do turno: só entra carta da mesma cor ou do mesmo símbolo, e quem não tem o que jogar compra do monte.',
		rules: [
			'Jogue uma carta da mesma cor ou do mesmo número/símbolo da mesa.',
			'Sem carta que combine, compre uma do monte; se ela servir, pode jogá-la na hora.',
			'Pular e Espelhar tiram a vez do adversário — com dois jogadores, Espelhar vale como Pular.',
			'+2 e +4 fazem o adversário comprar e ainda devolvem a vez para quem jogou.',
			'O +4 só é liberado quando a mão não tem nenhuma carta da cor da mesa.',
			'Curinga escolhe a cor que a mesa passa a exigir até o próximo curinga.',
			'Quem baixar a última carta leva a mão, e a partida é melhor de três mãos.',
			'No app Android, o botão 📶 Online conecta dois celulares por Bluetooth e cada um vê só a própria mão.',
		],
		links: [
			{ label: 'Jogos de cartas — Wikilivros', url: 'https://pt.wikibooks.org/wiki/Jogos_de_cartas' },
		],
	},
	'vinte-um': {
		about:
			'Você joga contra a banca. A ideia é somar o máximo possível sem passar de 21: quem estoura perde na hora, e quem para precisa terminar com mais pontos que a banca.',
		rules: [
			'Ás vale 1 ou 11, figuras valem 10 e as demais cartas valem o próprio número.',
			'Peça quantas cartas quiser; passar de 21 é estouro e derrota imediata.',
			'Ao parar, a banca compra até chegar a 17 e então compara os totais.',
			'Empate anula a rodada e ninguém pontua.',
			'A partida vai até 5 rodadas ganhas.',
			'No app Android, o botão 📶 Online conecta dois celulares por Bluetooth e cada um joga a própria mão contra a mesma banca.',
		],
		links: [
			{ label: 'Baralho de 52 cartas — Wikipédia', url: 'https://pt.wikipedia.org/wiki/Baralho' },
			{ label: 'Jogos de cartas — Wikilivros', url: 'https://pt.wikibooks.org/wiki/Jogos_de_cartas' },
		],
	},
	cobrinha: {
		about:
			'Duas cobrinhas correm na mesma grade atrás da mesma maçã. Cada maçã comida vale 10 pontos e faz a cobra crescer; bater na parede, no próprio corpo ou na outra cobra tira a cobra da partida — mas a parede pode ser atravessável, e aí quem sai de um lado volta pelo outro.',
		rules: [
			'Arraste o direcional para virar: a cobra não volta de frente para o próprio corpo.',
			'Coma a maçã para crescer e somar 10 pontos.',
			'O botão das bordas, ao lado do modo de jogo, abre a escolha: duras (bater na borda encerra) ou atravessáveis (sai de um lado e volta pelo outro). O tracejado no tabuleiro avisa que a borda atravessa, e a escolha fica salva no aparelho.',
			'Morder o próprio corpo ou bater na outra cobra encerra a partida; na borda dura, encostar nela também.',
			'Quem continua viva vence; se as duas baterem juntas, ganha quem tiver mais pontos.',
			'A cada maçã a partida acelera, então o espaço começa a faltar.',
			'Contra o bot ele caça a maçã pelo caminho mais curto e foge quando não há saída.',
			'No modo versus cada jogador tem o seu direcional na mesma tela.',
			'Na sala (dois aparelhos) o anfitrião roda o relógio e manda o estado a cada passo: o convidado só vira a própria cobra, e a borda escolhida no aparelho do anfitrião vale para os dois.',
			'No modo solo existe uma cobra só: a partida acaba quando ela bate e a pontuação das maçãs é o resultado, guardada como recorde.',
		],
		links: [
			{ label: 'Jogo da cobrinha — Wikipédia', url: 'https://pt.wikipedia.org/wiki/Jogo_da_cobrinha' },
		],
	},
	ovni: {
		about:
			'Um disco voador alienígena atravessa a superfície da Lua. Qualquer toque na tela liga o motor: o disco sobe enquanto o dedo está apoiado e cai devagar quando sai, como manda a gravidade lunar. As colunas de rocha chegam pela direita com uma abertura no meio, e o disco desvia subindo ou descendo.',
		rules: [
			'Antes de decolar abre a configuração: arraste o carrossel (ou use as setas), toque na nave e trave a escolha. O chip ao lado do título reabre a escolha no meio da partida — a partida pausa e volta ao confirmar.',
			'Toque em qualquer lugar da tela — o placar, o campo, a dica: tudo liga o motor e sobe o disco.',
			'Segure o dedo sem soltar e o disco continua subindo até o teto.',
			'Toques rápidos também sobem: cada toque segura o motor por um instante, então dá para subir batendo na tela.',
			'Solte o dedo: o disco cai devagar e continua descendo até você segurar de novo.',
			'O motor responde na hora, mas a gravidade lunar puxa de volta assim que o dedo sai: comece o desvio antes de chegar na coluna.',
			'Passe pela abertura da coluna: bater na rocha ou no solo lunar encerra a partida.',
			'Cada coluna ultrapassada vale 10 pontos e a abertura fecha um pouco até o fim da fase.',
			'Fase 1 tem 12 colunas na Lua. O teto é livre: encostar nele não quebra o disco.',
			'Na sala (dois aparelhos) cada um voa a própria travessia: quem passar mais colunas vence, o placar desempata e completar a fase é a linha de chegada. A nave é só sua; os bônus valem sempre.',
		],
		links: [
			{ label: 'Lua — Wikipédia', url: 'https://pt.wikipedia.org/wiki/Lua' },
			{
				label: 'Ovni — Wikipédia',
				url: 'https://pt.wikipedia.org/wiki/Objeto_voador_n%C3%A3o_identificado',
			},
		],
	},
	navinha: {
		about:
			'A nave é vista de cima e atravessa o setor da esquerda para a direita enquanto o cenário estelar corre ao contrário. Os controles são os mesmos do Ovni: segurar a tela liga o motor e a nave sobe, soltar deixa a gravidade puxar. A diferença é o canhão: a nave atira sozinha, numa rajada contínua que sai do bico na direção em que ela aponta — subir inclina os tiros para cima e cair inclina para baixo. Drones e asteroides chegam pela direita e precisam cair antes de encostar na nave.',
		rules: [
			'Toque em qualquer lugar da tela para decolar e segure para subir; solte e a nave desce devagar.',
			'A rajada é automática: um tiro a cada instante, saindo do bico na direção em que a nave está inclinada.',
			'Subindo, os tiros sobem; caindo, os tiros descem. Use a inclinação para acertar o inimigo na altura certa.',
			'O drone cai com um tiro e vale 10 pontos; o asteroide aguenta dois e vale 25.',
			'Cada inimigo destruído conta para limpar o setor: o setor 1 pede 10, e o alvo cresce a cada setor.',
			'A nave começa com três vidas. Bater em um inimigo ou raspar no chão custa uma vida, e a nave fica piscando (invulnerável) por um instante.',
			'Sem vidas, a partida acaba e a pontuação vira recorde no aparelho.',
			'Limpar o setor vale 100 pontos de bônus e leva a nave, a pontuação e as vidas para o setor seguinte.',
			'No navegador o teclado joga: espaço ou seta para cima seguram o motor.',
		],
		links: [
			{ label: 'Shoot \'em up — Wikipédia', url: 'https://pt.wikipedia.org/wiki/Shoot_%27em_up' },
			{ label: 'Asteroides — Wikipédia', url: 'https://pt.wikipedia.org/wiki/Asteroide' },
		],
	},
	blocos: {
		about:
			'As peças caem do topo do poço e você decide onde encaixá-las. Uma linha inteira some e rende pontos; quanto mais linhas de uma vez, mais vale. A cada dez linhas o jogo acelera, e a partida acaba quando a pilha chega no teto.',
		rules: [
			'Use os botões para mover a peça: ← e → deslocam, ⟳ gira e ↓ desce uma casa.',
			'Cair derruba a peça até o fundo na hora e vale 2 pontos por linha percorrida.',
			'Descer com ↓ vale 1 ponto por linha.',
			'Linha cheia sai do poço: 1 linha vale 100, 2 valem 300, 3 valem 500 e 4 valem 800 pontos.',
			'Os pontos são multiplicados pelo nível: a cada 10 linhas o nível sobe e a queda fica 70 ms mais rápida.',
			'A sombra quadriculada mostra onde a peça vai cair.',
			'A partida termina quando a peça nova não cabe no topo; a pontuação vira recorde no aparelho.',
			'No navegador o teclado joga: setas movem e giram, espaço derruba, P pausa e Enter começa.',
		],
		links: [{ label: 'Tetris — Wikipédia', url: 'https://pt.wikipedia.org/wiki/Tetris' }],
	},
	caixas: {
		about:
			'Um construtor anda dentro do poço, no chão e em cima das caixas, enquanto caixas iguais descem do teto em colunas sorteadas. Ele anda de lado, sobe uma casa por vez e empurra com as mãos a caixa da frente — a que está caindo ou a que já encaixou — uma coluna adiante, avançando junto; uma caixa por empurrão. Linha completa some e rende pontos, e a obra termina quando a pilha chega no teto — ou antes, se uma caixa cair na cabeça do construtor: ela explode e a partida acaba.',
		rules: [
			'Toque em qualquer lugar da área do jogo para o construtor andar até essa coluna; no direcional, arraste para ← ou → (um passo por arrasto) e no teclado valem as setas.',
			'Arraste o direcional para cima (ou aperte a seta ↑) para subir uma casa: é assim que ele chega no topo da pilha e anda sobre as caixas. Sem apoio embaixo, o passo de lado o derruba até o chão.',
			'Empurrar (ou espaço) empurra a caixa da frente uma coluna e o construtor avança junto: vale para a caixa que está caindo na altura dele e para a que já encaixou no chão ou na pilha.',
			'Uma caixa por empurrão: se a coluna da frente já tem caixa, o empurrão não acontece.',
			'Caixa empilhada só sai se for o topo da coluna dela. Empurrada para uma coluna sem apoio embaixo, ela não fica no ar: desce sozinha e encaixa onde parar — e só uma dessas por vez, então espere a primeira descer antes de mandar outra.',
			'O passo barrado vira ele de frente para a caixa: toque na coluna dela e empurre. A aba do capacete e os braços esticados mostram para onde ele empurra.',
			'Caixa que cai na casa do construtor explode na hora: a partida acaba ali, com o poço tremendo. Saia de baixo dela — a sombra tracejada denuncia quando a caixa vem na cabeça dele, e vale também para a caixa que ele mesmo empurrou para o vazio.',
			'As caixas são todas iguais: cada uma vale 1 ponto ao encaixar.',
			'Linha completa some e vale 10 pontos; a cada 5 linhas o nível sobe e a queda fica 45 ms mais rápida.',
			'A sombra tracejada mostra o canto onde a caixa que está caindo vai encaixar — e para na casa do construtor quando ela vai cair nele.',
			'A partida termina quando uma caixa encaixa na primeira linha sem completá-la.',
			'No navegador: setas andam e sobem, espaço empurra, P pausa e Enter começa.',
		],
		links: [{ label: 'Tetris — Wikipédia', url: 'https://pt.wikipedia.org/wiki/Tetris' }],
	},
	stop: {
		about:
			'O Stop (adedonha) sorteia uma letra e cinco categorias. Cada jogador preenche uma palavra por categoria antes do tempo acabar e aperta STOP para passar o aparelho. No fim, as respostas são conferidas: quem deu a única resposta leva mais pontos.',
		rules: [
			'A letra e as cinco categorias são sorteadas no começo de cada rodada.',
			'Cada jogador tem 45 segundos para preencher as categorias; o tempo esgotado encerra o turno.',
			'Quando terminar, aperte STOP e entregue o aparelho para o próximo jogador.',
			'A resposta precisa começar com a letra da rodada; acento e maiúscula não contam.',
			'Resposta que só você deu vale 10 pontos; a mesma resposta dada por outra pessoa vale 5.',
			'Categoria vazia ou fora da letra não pontua.',
			'A conferência mostra palavra por palavra quanto cada um fez na rodada.',
			'São 5 rodadas; no modo versus ganha quem somar mais pontos, e no solo a pontuação vira recorde.',
		],
		links: [{ label: 'Adedonha — Wikipédia', url: 'https://pt.wikipedia.org/wiki/Adedonha' }],
	},
	memoria: {
		about:
			'As cartas ficam viradas para baixo e cada jogador abre duas por vez. Achou um par igual, ganha o ponto e joga de novo; errou, as cartas voltam a fechar e a vez passa. Vence quem terminar com mais pares.',
		rules: [
			'Abra duas cartas: se as figuras forem iguais, o par é seu e você continua jogando.',
			'Errou o par, as duas cartas fecham de novo e a vez passa para o outro.',
			'Cada carta encontrada fica aberta, então a memória vale mais que a sorte.',
			'No modo contra o bot ele só usa as cartas que já viu e às vezes esquece uma posição.',
			'Escolha entre 6, 10 ou 15 pares (12, 20 ou 30 cartas) — no modo online a escolha vale para os dois celulares.',
			'Ganha quem tiver mais pares quando todas as cartas estiverem casadas; empate é possível.',
			'A primeira partida da sala sorteia quem abre; da segunda em diante começa quem venceu a anterior (no empate o início alterna).',
			'No app Android, o botão 📶 Online conecta dois celulares por Bluetooth ou rede local e o anfitrião embaralha para os dois.',
		],
		links: [{ label: 'Jogo da memória — Wikipédia', url: 'https://pt.wikipedia.org/wiki/Jogo_de_mem%C3%B3ria' }],
	},
};
