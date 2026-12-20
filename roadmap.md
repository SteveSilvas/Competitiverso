# Roadmap

## Sala Bluetooth (pedido em andamento)

### Concluído

- **Modo Bluetooth só no Android.** `bluetoothAvailable()` em `src/constants/gameModes.ts` centraliza a checagem; `modesFor()` e `platformModeOptions()` tiram o modo da home, do seletor das partidas e do modal. No navegador sobram bot e versus. Quando o iOS entrar, basta incluir a plataforma nessa função.
- **Sala criada na home.** Escolher *Sala Bluetooth* abre o `RoomModal`: um celular cria (código de 4 dígitos) e os outros entram pelo código. A conexão vive no `RoomProvider`, no `_layout.tsx`, então a sala continua de pé enquanto se navega entre os jogos — antes cada tela `/online` abria e fechava a sua.
- **Entrada em conjunto.** Quem abre um jogo manda `ENTER` para o anfitrião; ele atualiza o snapshot e avisa a sala (`RoomToasts`: "Jogador 2 entrou em Damas"). A tela do jogo fica em `Aguardando a sala` mostrando quem já entrou e só começa quando todos os participantes da sala entraram (`useRoomGame` → `gate === 'ready'`).
- **Capacidade por jogo.** `GAMES_CATALOG[].online` (`min`/`max`) decide os avisos: faltam participantes (com *Adicionar membro*), sala maior que o jogo (com a lista de jogos que cabem) e jogo já escolhido por outra pessoa (`other-game`, com atalho para o jogo certo).
- **Apelido na sessão (Etapa 3).** O modal da sala tem o campo *Seu apelido*, que vira o nome do participante e o nome da sala ("Sala do Steve"). O apelido é guardado só no aparelho por `src/storage/session.ts` (web: `sessionStorage`, por aba) e `src/storage/session.native.ts` (Android/iOS: arquivo JSON no `Paths.cache` do app, via `expo-file-system`). `RoomProvider` carrega o apelido ao montar, manda no `HELLO` e o anfitrião usa no snapshot; trocar o apelido no meio da sala atualiza a sala e reenvia o `HELLO`.
- **Reconexão com assento guardado (Etapa 3).** Se um convidado cai, o anfitrião não o remove na hora: marca `offline` no snapshot (`markOffline`), avisa a sala e guarda o assento por 90 s (`RECONNECT_GRACE_MS`). Quem caiu vê *Reconectar* (no modal e no `RoomGate`) e volta com o mesmo id, então o assento é o mesmo. Ao reconectar, o anfitrião reenvia os últimos pacotes de jogo (`lastPayloadsRef`) e o ludo manda `SEATS` junto de cada `STATE`; `useRoomGame` distingue partida nova de retomada (`matchKey` das entradas → `onConnected` vs `onResumed`).
- **Ludo para 3–4 (Etapa 2).** Sala de 2 joga no tabuleiro de 2 cores (como antes); de 3 joga no de 4 cores com bot no assento vazio; de 4, todos humanos. Os assentos são cores fixadas no início da partida (`SEATS`), o assento de quem manda a jogada vem do participante que enviou (não do payload) e o bot é rodado pelo anfitrião. `ludo.online` passou a aceitar 2–4.

### Falta para fechar o pedido

- [ ] **Revisar `online.min/max`** dos outros jogos conforme os modos multiplayer forem existindo (dominó em dupla, truco em quartetos, pife com mais gente). Hoje só o ludo passa de 2.
- [ ] **Dificuldade do bot no ludo de 3.** É o mesmo `chooseBotPawn` do modo local, que joga bem (venceu as simulações). Falta um nível mais leve para o assento de sala.
- [ ] **Aviso persistente.** O "Fulano entrou em Damas" hoje é um toast de 4,5 s. Falta um banner fixo na home e na sala com botão *Ir para Damas* enquanto o jogo estiver esperando.
- [ ] **Reconexão automática.** Hoje voltar é um toque em *Reconectar*; falta tentar sozinho ao detectar a queda e mostrar o estado da tentativa.
- [ ] **Apelido no perfil.** O apelido só existe dentro da sala; falta um lugar óbvio para trocá-lo fora dela e usar o mesmo nome no ranking local.
- [ ] **Saída no meio da partida.** Hoje avisa os outros e encerra a tela; falta definir W.O., pausa ou espera com prazo.
- [ ] **Limite de convidados.** A topologia `P2P_STAR` do Nearby Connections tem limite de conexões simultâneas; validar quantos convidados cabem na prática e o que mostrar no excedente.
- [ ] **Teste em dois (ou mais) Androids.** Nada de rádio foi validado até aqui: a lógica pura da sala foi simulada no Node (`roomTypes`) e o build web foi conferido, mas anunciar/descobrir/conectar só se prova em aparelho.
- [ ] **iOS.** Quando o modo entrar no iOS: incluir a plataforma em `bluetoothAvailable()` e corrigir `supported` em `src/net/nearby.native.ts`, que hoje diz `true` para qualquer nativo (o iOS não tem advertising no Nearby Connections, então a sala precisaria de outro desenho).
- [ ] **Ajuda no app.** O modal explica o fluxo em texto; falta uma tela de ajuda curta com o passo a passo (criar, entrar pelo código, adicionar membro, entrar no jogo junto).
