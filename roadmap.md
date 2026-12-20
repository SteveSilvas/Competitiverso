# Roadmap

## Sala Bluetooth (pedido em andamento)

### Concluído

- **Modo Bluetooth só no Android.** `bluetoothAvailable()` em `src/constants/gameModes.ts` centraliza a checagem; `modesFor()` e `platformModeOptions()` tiram o modo da home, do seletor das partidas e do modal. No navegador sobram bot e versus. Quando o iOS entrar, basta incluir a plataforma nessa função.
- **Sala criada na home.** Escolher *Sala Bluetooth* abre o `RoomModal`: um celular cria (código de 4 dígitos) e os outros entram pelo código. A conexão vive no `RoomProvider`, no `_layout.tsx`, então a sala continua de pé enquanto se navega entre os jogos — antes cada tela `/online` abria e fechava a sua.
- **Entrada em conjunto.** Quem abre um jogo manda `ENTER` para o anfitrião; ele atualiza o snapshot e avisa a sala (`RoomToasts`: "Jogador 2 entrou em Damas"). A tela do jogo fica em `Aguardando a sala` mostrando quem já entrou e só começa quando todos os participantes da sala entraram (`useRoomGame` → `gate === 'ready'`).
- **Capacidade por jogo.** `GAMES_CATALOG[].online` (`min`/`max`) decide os avisos: faltam participantes (com *Adicionar membro*), sala maior que o jogo (com a lista de jogos que cabem) e jogo já escolhido por outra pessoa (`other-game`, com atalho para o jogo certo).
- **Ludo para 3–4 (Etapa 2).** Sala de 2 joga no tabuleiro de 2 cores (como antes); de 3 joga no de 4 cores com bot no assento vazio; de 4, todos humanos. Os assentos são cores fixadas no início da partida (`SEATS`), o assento de quem manda a jogada vem do participante que enviou (não do payload) e o bot é rodado pelo anfitrião. `ludo.online` passou a aceitar 2–4.

### Falta para fechar o pedido

- [ ] **Revisar `online.min/max`** dos outros jogos conforme os modos multiplayer forem existindo (dominó em dupla, truco em quartetos, pife com mais gente). Hoje só o ludo passa de 2.
- [ ] **Dificuldade do bot no ludo de 3.** É o mesmo `chooseBotPawn` do modo local, que joga bem (venceu as simulações). Falta um nível mais leve para o assento de sala.
- [ ] **Nome dos jogadores.** O `nearby` não expõe o nome do próprio aparelho, então a sala usa "Anfitrião" e "Jogador N". Falta apelido editável no modal (ou `expo-device` para pegar o nome do celular).
- [ ] **Aviso persistente.** O "Fulano entrou em Damas" hoje é um toast de 4,5 s. Falta um banner fixo na home e na sala com botão *Ir para Damas* enquanto o jogo estiver esperando.
- [ ] **Reconexão.** Se um convidado cair, ele sai da sala e precisa entrar de novo pelo código. Falta retomar a partida ao reconectar (os protocolos mandam estado completo, então dá para reenviar o `STATE`/`VIEW` para o assento que voltou).
- [ ] **Saída no meio da partida.** Hoje avisa os outros e encerra a tela; falta definir W.O., pausa ou espera com prazo.
- [ ] **Limite de convidados.** A topologia `P2P_STAR` do Nearby Connections tem limite de conexões simultâneas; validar quantos convidados cabem na prática e o que mostrar no excedente.
- [ ] **Teste em dois (ou mais) Androids.** Nada de rádio foi validado até aqui: a lógica pura da sala foi simulada no Node (`roomTypes`) e o build web foi conferido, mas anunciar/descobrir/conectar só se prova em aparelho.
- [ ] **iOS.** Quando o modo entrar no iOS: incluir a plataforma em `bluetoothAvailable()` e corrigir `supported` em `src/net/nearby.native.ts`, que hoje diz `true` para qualquer nativo (o iOS não tem advertising no Nearby Connections, então a sala precisaria de outro desenho).
- [ ] **Ajuda no app.** O modal explica o fluxo em texto; falta uma tela de ajuda curta com o passo a passo (criar, entrar pelo código, adicionar membro, entrar no jogo junto).
