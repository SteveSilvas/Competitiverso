This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Design tokens

A paleta vive em `src/theme/colors.js` (fonte única de verdade) e é consumida de duas formas:

- `tailwind.config.js` — classes utilitárias NativeWind: `bg-space-bg`, `bg-surface`, `border-border`, `bg-pastel-mint`, `text-pastel-lavender`, `text-text-primary`, `text-text-secondary`, etc.
- código React Native — `import { colors } from '@/theme/colors'` para `StyleSheet`, `StatusBar` e `Stack.screenOptions`.

Não escreva hex direto em telas ou componentes: adicione o tom em `src/theme/colors.js` e use o token.

O `src/global.css` entra no `src/app/_layout.tsx` pelo alias (`import '@/global.css'`), igual ao resto do código. O CSS é o input do NativeWind (`metro.config.js`), então se o caminho quebrar a tela perde o reset do Tailwind e as regras web (`.game-card`, scroll do body) sem erro visível — confira com `npx expo export --platform web` e um `grep game-card` no CSS gerado.

A arte dos cards da home fica em `assets/images/games/<id>.png` (600x400) e é referenciada pelo campo `image` do `GAMES_CATALOG`. Sem `image`, o card cai no emoji sobre um fundo do `accentColor`.

Cada card tem o botão "Ver detalhes", que abre `GameDetailsModal` (`src/components/GameDetailsModal.tsx`) com o conteúdo de `src/constants/gameDetails.ts` (como funciona, regras principais e links úteis no fim, abertos via `Linking.openURL`). Jogo novo no catálogo precisa de entrada nos dois arquivos.

Toda tela de jogo mostra o jogador da vez com `TurnBanner` (`src/components/TurnBanner.tsx`): cor de acento do jogador, avatar pulsando, `label` com o nome de quem joga e `hint` com a ação esperada. Use `muted` quando o turno é do bot e `kicker` para estados como "FIM DE JOGO". Não repita "Sua vez" no `hint` — os motores devolvem só a instrução (`lastAction`).

O botão de voltar do topo é sempre `BackButton` (`src/components/BackButton.tsx`), nunca um `router.back()` solto: com link direto, refresh ou deep link não existe histórico, o `back()` não faz nada e o botão parece morto. O componente lê `useCanGoBack()` — `router.canGoBack()` lança erro no web — e, sem histórico, faz `router.replace('/')`. Não dá para usar o `Pressable`/`Text` em cada tela porque aí o tamanho diverge (px-3.5/text-xs em umas, px-4/text-sm em outras).

O fim de partida é anunciado com `VictoryModal` (`src/components/VictoryModal.tsx`), sempre com borda fina (1px) na cor do acento: `outcome="win"` usa `colors.win` (verde), `"loss"` usa `colors.loss` (vermelho) e `"draw"` usa `textSecondary`. Contra o bot o acento é sempre verde/vermelho; em partida local (damas, velha, xadrez) passe `accentColor` com a cor do vencedor e `kicker="FIM DE JOGO"`, porque a mesma tela serve aos dois jogadores. O botão primário recebe a ação de reiniciar da tela e "Ver tabuleiro" fecha o modal; ele volta a aparecer quando `visible` desce para `false` (partida reiniciada) e sobe de novo.

## Modo de jogo (seletor compartilhado)

O modo de jogo não é escolhido por botões soltos em cada tela: existe um componente único, `GameModeSelector` (`src/components/GameModePicker.tsx`), com o botão de ícone + texto e o modal de hexágonos regulares.

- Os modos e o que cada jogo entrega ficam em `src/constants/gameModes.ts` (`GAME_MODE_OPTIONS` e `MODE_SUPPORT`, indexado pelo slug da rota: `damas`, `batalha-naval`, `vinte-um`...). Jogo novo precisa de entrada em `MODE_SUPPORT`; modo que o jogo ainda não tem aparece desligado no modal com o texto de `MODE_UNAVAILABLE_HINT`.
- `GameModeSelector` recebe `mode`, `gameId` (slug) e `onChange`. Sem `gameId` a escolha vale para qualquer jogo (home); com `gameId` o modo `bluetooth` navega para `/<gameId>/online`.
- Os itens do modal são hexágonos regulares (`Hexagon` em `GameModePicker.tsx`, desenhado com `react-native-svg`, instalado por `npx expo install react-native-svg`): ícone + rótulo curto dentro, descrição abaixo e `EM USO` no modo ativo. O botão do topo usa o mesmo hexágono no lugar do quadrado; `GAME_MODE_OPTIONS` não tem mais `iconClass`, o fundo vem da cor do modo.
- Home (`src/app/index.tsx`): o seletor é o hexágono da esquerda no topo, `variant="hex"` (ícone do modo + `option.label` embaixo), e à direita fica o `ProfileButton` com as iniciais e o apelido truncado em 10 caracteres. O troféu de ranking foi removido. O modo não é estado local: vem de `useGameModePreference()` (`src/hooks/useGameModePreference.ts`), um store de módulo com assinatura (`useSyncExternalStore`) e persistência em `src/storage/session.ts`/`session.native.ts` — a escolha da home vale para todos os jogos e sobrevive à remontagem da tela (o `BackButton` troca a home por `/` quando não há histórico) e ao refresh no navegador. O card leva o modo explícito — `router.push({ pathname: game.route, params: { mode } })` — ou `${game.route}/online` quando o modo é Bluetooth; `supportsMode()` faz cair no bot quando o jogo não tem versus.
- Telas locais: `variant="pill"` no topo, ao lado do `Reiniciar`. Damas, velha, xadrez e tranca derivam `vsBot` do modo (`const vsBot = mode !== 'versus'`) com `resolveLocalMode(<slug>, useLocalSearchParams().mode, useGameModePreference())`: o `?mode=` da URL manda (link direto e card da home), senão vale o modo do seletor geral, e o resultado é sempre `bot` ou `versus`. Trocar o modo na partida grava a preferência (`setPreferredMode`) e atualiza a URL (`router.setParams`), então a home e o próximo jogo seguem a última escolha; os demais jogos passam `mode="bot"` fixo e só oferecem a saída para o lobby.
- Telas online: o seletor já vem dentro de `BluetoothHeader`, que descobre o jogo por `usePathname()`, grava a preferência (`setPreferredMode`) e troca para a tela local com `router.replace({ pathname: '/<jogo>', params: { mode } })`. Não duplique esse botão nas telas `/online`.
- O modo Bluetooth depende de plataforma: `bluetoothAvailable()` em `src/constants/gameModes.ts` devolve `true` só no Android, e `modesFor()`/`platformModeOptions()` filtram o modo fora dali. No navegador o hexágono nem aparece. Quando o iOS entrar, basta incluir a plataforma nessa função (o resto do app já pergunta por ela) e corrigir `supported` em `src/net/nearby.native.ts`, que hoje diz `true` para qualquer nativo.
- Os ícones são `MaterialCommunityIcons` de `@expo/vector-icons` (instalado com `npx expo install @expo/vector-icons`), coloridos pelos tokens de `src/theme/colors.js`. Evite emoji no seletor: nem todo navegador desktop tem fonte de emoji.

## Partida por Bluetooth (dois celulares)

Todos os onze jogos do catálogo têm um modo em que cada jogador usa o próprio aparelho: `/ludo/online`, `/domino/online`, `/damas/online`, `/velha/online`, `/batalha-naval/online`, `/xadrez/online`, `/pife/online`, `/tranca/online`, `/truco/online`, `/uno/online` e `/vinte-um/online`. A conexão usa `expo-nearby-connections` (Google Nearby Connections no Android, `P2P_STAR`) — sem pareamento e sem internet.

- **Expo Go não roda esse modo.** A lib tem código nativo: é preciso um development build (`eas build --profile preview`, que gera APK) ou `npx expo run:android`.
- **Nunca importe `expo-nearby-connections` direto numa tela.** O acesso fica atrás de `src/net/nearby.ts` (stub do web) e `src/net/nearby.native.ts` (implementação real): o Metro escolhe pelo sufixo `.native` e o bundle web continua exportando sem a lib nativa.
- Cada jogo tem seu protocolo em `src/net/<jogo>Protocol.ts`, sempre com o host como autoridade: o convidado só pede a jogada (`MOVE`/`PLAY`/`DRAW`/`PASS`), o host valida contra o motor (`applyRemoteMove`, `applyRemotePlay`...) e devolve o estado. Nunca deixe o convidado calcular estado — é assim que não há dessincronização.
- Ludo online é o único com mais de dois assentos: os assentos são **cores** (`SEAT_COLORS` em `src/net/ludoProtocol.ts`), fixadas no início da partida por uma mensagem `SEATS` (id do participante → cor) — quem sai não muda a cor de ninguém. Sala de 2 usa o tabuleiro de 2 cores; de 3 usa o de 4 e o quarto assento é do bot, rodado **pelo anfitrião** (`botColorFor` + `chooseBotPawn`/`rollDice` no efeito de turno); de 4, todos humanos. O bot da sala chama `chooseBotPawn(state, 'easy')`: o nível leve de `LudoBotLevel` em `src/engines/ludo/ludoEngine.ts`, que deixa captura passar e às vezes escolhe peão à toa — o modo local continua no `normal`, que joga bem. O terceiro parâmetro (`random`) é injetável para simular partidas no Node. O assento de quem manda `ROLL`/`MOVE` vem de `fromId` (a sala entrega o participante), nunca do payload.
- Damas, velha, ludo e xadrez mandam o estado inteiro (`STATE`), porque não há informação escondida. Dominó, truco, pife, tranca, uno, 21 e batalha naval não: o host manda um `VIEW` montado com `buildView(state, seat)`, que traz só a mão (ou os navios) de quem recebe e a contagem do outro. No pife 3–4, no dominó 2–4 e no truco 2 ou 4, `buildPifeMultiView`/`buildDominoMultiView`/`buildTrucoMultiView` montam uma visão por assento e `room.sendTo(participantId, ...)` entrega cada uma só ao peer daquele participante. Nunca mande o estado completo para o convidado nesses jogos, senão ele lê as cartas ou os navios do adversário.
- Truco tem mais pedidos que os outros: `PLAY`, `TRUCO`, `ANSWER` (aceitar/correr) e `NEXT_HAND`. No quartetos, o parceiro de quem pediu também não responde (`applyRemoteTrucoAnswer` recusa a mesma dupla), e a mão seguinte só abre com `handWinner` definido. O motor multiassento é `src/engines/truco/trucoMultiEngine.ts`; o local de dois jogadores continua no `trucoEngine.ts`.
- O tabuleiro de damas é desenhado na perspectiva de quem olha: `CheckersBoard` recebe `flipped` e o convidado (Menta) vê as próprias peças embaixo. O placar segue a mesma lógica — oponente em cima, você embaixo.
- Os motores escrevem "Você"/"Bot" no `lastAction`/`winReason`. Em partida online, `personalize()` (`src/net/seatText.ts`) troca esses rótulos pelo nome do oponente que chegou no `room.peer`, inclusive no meio da frase ("você levou 3 pontos") e nas frases de posse ("Vaza do bot" vira "Vaza sua"/"Vaza de Ana"). Não escreva texto de jogador direto no motor.
- A conexão Bluetooth vive no `RoomProvider` (`src/net/room/RoomProvider.tsx`), montado no `_layout.tsx` acima do `Stack`: a sala criada na home sobrevive à troca de tela. Ele anuncia (anfitrião) ou descobre por código (convidado), aceita convites automaticamente e guarda o snapshot da sala (`participants`, `gameId`, `entered`). Permissões de runtime (BLUETOOTH_SCAN/CONNECT/ADVERTISE, localização e NEARBY_WIFI_DEVICES no Android 13+) são pedidas ali; o manifesto é preenchido pelo config plugin da lib.
- A sala é **estrela com o anfitrião como autoridade**: convidados mandam `HELLO`/`ENTER`/`LEAVE_GAME`, o anfitrião aplica em `src/net/room/roomTypes.ts` (funções puras, testáveis no Node) e transmite `STATE`; `GAME` leva o payload do jogo e o anfitrião retransmite para os outros assentos. Nenhum convidado fala com outro convidado direto.
- O nome do serviço de descoberta carrega o **código de 4 dígitos** (`COMPETITIVERSO_SALA_<código>`), então duas rodas na mesma casa não se misturam.
- Primeiro acesso pede o apelido: a home monta o `NicknameModal` (`src/components/NicknameModal.tsx`) quando `room.nicknameReady && !room.nickname && !room.nicknameAsked`. `nicknameReady` marca o fim da leitura da sessão (sem ele o modal piscaria para quem já tem nome), e *Depois* grava `nicknameAsked` na sessão para não perguntar de novo; salvar usa `room.setNickname`, o mesmo caminho do modal da sala e do perfil.
- Perfil: o hexágono da direita abre `/perfil` (`src/app/perfil/index.tsx`). A tela edita o apelido da sessão com `room.setNickname` (o mesmo da sala), mostra as iniciais em um `Hexagon` maior e avisa quando salva; *Remover apelido* usa `room.clearNickname()` para apagar e marcar `nicknameAsked` numa gravação só. O `Hexagon` compartilhado fica em `src/components/Hexagon.tsx`; `ProfileButton` (`src/components/ProfileButton.tsx`) exporta `profileInitials` e `truncateProfileName` (10 caracteres + `…`). Sem nome, o botão mostra `?` e "Perfil"; o `NicknameModal` do primeiro acesso continua na home.
- Apelido e reconexão: o apelido fica em `src/storage/session.ts` (web, `sessionStorage`) e `src/storage/session.native.ts` (Android/iOS, JSON em `Paths.cache` via `expo-file-system`), carregado pelo `RoomProvider`. Ele vai no `HELLO`, nomeia o participante e a sala (`roomTitle` → "Sala do Steve"). Quem cai não é removido na hora: o anfitrião marca `offline`, guarda o assento por `RECONNECT_GRACE_MS` (90 s) e, quando a pessoa volta com o mesmo id, reenvia os últimos pacotes de jogo. `useRoomGame` compara as entradas (`matchKey`) para chamar `onConnected` (partida nova) ou `onResumed` (retomada).
- Reconexão automática: quando o convidado cai, `RoomProvider` chama `scheduleAutoReconnect` (até `AUTO_RECONNECT_ATTEMPTS`, com `AUTO_RECONNECT_DELAY_MS` entre tentativas e `AUTO_RECONNECT_SCAN_MS` por busca). Cada tentativa reusa `prepare`, para o anúncio, procura `serviceName(code)` e conecta no primeiro par encontrado; falha de conexão, timeout ou fim da busca agenda a próxima. O contexto expõe `reconnectStatus` (`trying`/`failed`) e `reconnectAttempt`; a home, o `RoomModal` e o `RoomGate` mostram o estado, e o botão *Reconectar* reinicia a sequência. `resetReconnectState` limpa timers ao conectar, receber `STATE`, criar/entrar/sair da sala.
- Tela de jogo online usa `useRoomGame(<id>, { onMessage, onConnected, onDisconnected })` (`src/net/room/useRoomGame.ts`), que devolve `phase`, `seat`, `peer`, `send` e `leave` no mesmo formato do protocolo antigo, mais `gate` (`lobby`/`too-few`/`too-many`/`other-game`/`waiting`/`ready`). Enquanto `phase !== 'CONNECTED'`, renderize `<RoomGate room={room} gameId="<id>" notice={notice} />`: ele cobre criar sala, faltar gente, sala cheia demais, jogo trocado e a espera por quem ainda não entrou.
- A capacidade online de cada jogo fica em `GAMES_CATALOG[].online` (`min`/`max`) e é o que decide os avisos de sala cheia/vazia. Ludo, pife e dominó em dupla aceitam 2–4; truco aceita 2 ou 4 (`validCounts: [2, 4]`, com `invalid-count` no `useRoomGame`); os outros jogos seguem 2/2 (ver `roadmap.md`).
- Pife 3–4: `src/engines/pife/pifeMultiEngine.ts` é o motor de assentos (`P0`–`P3`, mãos/wins por assento, turno circular, reciclagem e limite de jogadas) usado só no online; o modo local continua no `pifeEngine.ts` de dois jogadores. `src/net/pifeProtocol.ts` valida as mensagens e monta `buildPifeMultiView(state, viewer, names)`, com a mão do destinatário e a contagem dos outros. O anfitrião aplica `DRAW`/`DISCARD`/`NEXT_HAND` do `fromId` mapeado para o assento e publica uma `VIEW` privada por participante com `sendGameTo`; `GAMES_CATALOG.pife.online` é `2/4`.
- Dominó 2–4: `src/engines/domino/dominoMultiEngine.ts` aceita 2–4 assentos; com 4, D0+D2 formam a dupla A e D1+D3 a dupla B, com 2/3 cada um joga por si e o monte continua. O online usa `dominoProtocol.ts` (`buildDominoMultiView`, `PLAY`/`DRAW`/`PASS`/`RESTART`) e o anfitrião manda `VIEW` privada por assento com `sendGameTo`; simule partidas completas nos três tamanhos ao mexer no motor.
- Truco 2 ou 4: `src/engines/truco/trucoMultiEngine.ts` usa assentos `T0`–`T3`, com T0+T2 na dupla A e T1+T3 na B; a mão tem 3 cartas por jogador e termina em 2 vazas. A sala só começa com 2 ou 4 (`online.validCounts`), o anfitrião é a autoridade e cada assento recebe uma `VIEW` privada. Simule partidas completas nos dois tamanhos ao mexer no motor.
- Os componentes de jogo são compartilhados entre o modo local e o online: `CheckersBoard`, `VelhaBoard`, `DominoTable`, `DominoHand`, `TrucoTable`/`TrucoMultiTable`/`TrucoHand`/`TrucoCardFace`, `LudoBoard`, `ChessBoard`, `BatalhaBoards`, `PifeTable`/`PifeHand`/`PifePiles`, `TrancaTable`/`TrancaHand`/`TrancaMelds`/`TrancaPiles`, `UnoTable`/`UnoHand`/`UnoColorPicker` e `BlackjackTable`/`BlackjackHand`. A prop `interactive` decide se o toque vale (turno do jogador na tela). Mudou o visual de um jogo? Mude no componente, nunca só na tela.
- O topo (`BluetoothHeader`) e o portão de entrada (`RoomGate`) são os mesmos nas onze telas online. Tela online nova deve reusar os dois em vez de copiar o markup. O aviso de sala (`RoomToasts`) e o modal de sala (`RoomModal`) são renderizados pelo provider, então aparecem em qualquer tela.
- Ajuda da sala: `/ajuda` (`src/app/ajuda/index.tsx`) tem o passo a passo de criar, entrar, adicionar membro e entrar no jogo junto. O `RoomModal` abre a tela pelo link *Como funciona* e a home repete o link no rodapé; o CTA usa `room.openModal()` + `router.replace('/')` e só aparece no Android (`bluetoothAvailable()`).
- Jogo esperando na sala: o toast de "Fulano entrou em Damas" some em 4,5 s, então o aviso que fica é o `RoomGameBanner` (`src/components/RoomGameBanner.tsx`), com o botão *Ir para o jogo*. O predicado é `useWaitingGame()` — a sala tem `gameId`, este aparelho ainda não está em `entered` e a tela atual não é a `/<jogo>/online`. Ele aparece na home (acima da grade) e no modal da sala (que cobre o banner); o botão usa `router.push` para a tela online, sem `enterGame` — quem entra no jogo é a própria tela.
- O rodapé com as ações da partida (rolar, pedir carta, parar, próxima mão) fica dentro de `room.phase === 'CONNECTED' && (...)`. Fora desse bloco o lobby mostra botões de jogada antes de qualquer conexão, porque o estado inicial já tem um turno válido.
- Uno e 21 precisam de ações por assento no motor (`playCardAs`, `drawAs`, `passAs`, `chooseColorAs` no uno; `vinteUmDuelEngine` com `hit`/`stand`/`applyRemoteHit`/`applyRemoteStand` no 21), porque no online os dois lados são jogadores de verdade.
- Para testar a lógica sem celular, compile o protocolo para CommonJS e rode uma simulação host↔convidado no Node (`npx tsc` com `outDir` temporário + script que troca `@/` por um hook em `Module._resolveFilename`). Um estado completo serializado fica em ~1,2 KB, bem abaixo do limite de payload do Nearby.

## Motores de jogo

A lógica de cada jogo fica em `src/engines/<jogo>/<jogo>Engine.ts`, sem React: funções puras que recebem e devolvem estado. A tela em `src/app/<rota>/index.tsx` só desenha e trata toque. `src/constants/games.ts` define o que aparece como jogável no catálogo.

Xadrez: valide qualquer mudança na geração de lances com perft contra posições conhecidas — inicial 20/400/8902/197281, Kiwipete 48/2039, `8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -` 14/191/2812. Compile o engine e conte `getLegalMoves` recursivamente: se o perft bate, roque, en passant, promoção e xeque estão corretos.

Pife: a mão precisa sempre terminar. Dois bots gananciosos trocando cartas no descarte não chegam ao fim sozinhos, por isso o engine encerra em empate quando o monte se esgota duas vezes (`PIFE_MAX_RECYCLES`) ou ao atingir `PIFE_MAX_TURNS` jogadas — mantenha esses limites ao mexer no bot. O motor multi (`pifeMultiEngine.ts`) reusa os mesmos limites e turnos circulares; simule 2–4 assentos ao mexer nele.

Truco: manilha fixa (todos os 4, na ordem paus > copas > espadas > ouros) e partida até 12 pontos, com o valor da mão subindo 1 → 3 → 6 → 9 → 12. Antes de alterar `resolveTrick` ou o truco, rode uma simulação de partidas completas: o estado não pode travar (vaza empatada não pontua e quem fez a vaza lidera a próxima).

21 (`/vinte-um`): `src/engines/vinte-um/vinteUmEngine.ts` é puro e a tela só dispara ações. A banca compra enquanto estiver abaixo de 17 (`DEALER_STANDS_ON`) e a partida vai até 5 rodadas ganhas (`VINTE_UM_MATCH_POINTS`); 21 na mão já passa a vez para a banca. Ao mexer nas regras, simule partidas completas: o estado não pode travar, o placar não pode passar de 5 e a rodada precisa sempre resolver.

Tranca (`/tranca`): `src/engines/tranca/trancaEngine.ts` usa dois baralhos (108 cartas com 4 coringas), 11 cartas na mão e um morto de 11 por jogador. Vermelhos 3 saem da mão e valem 100 pontos; 2 e coringa são curingas e cada jogo aceita no máximo 1. Jogo = 3+ cartas seguidas do mesmo naipe (Ás baixo ou alto, sem 3), canastra = 7+. O 3 preto e o curinga trancam o lixo. Para bater é preciso uma canastra; sem canastra o motor não deixa a mão ficar com menos de 2 cartas, senão a partida trava. O bot compra o morto quando tem canastra, pega o lixo quando o topo encaixa e baixa sequências por naipe. A mão termina por batida, monte vazio ou `TRANCA_MAX_TURNS` (120), sempre com placar por pontos. Ao mexer no motor, rode uma simulação bot×bot e host×convidado no Node: nenhuma partida pode passar do limite nem travar, e o convidado só pode receber a `VIEW` do próprio assento (nunca a mão do anfitrião).

## Android e publicação

- O app roda em edge-to-edge (`android.edgeToEdgeEnabled`). Por isso **não use `SafeAreaView` do `react-native`**: ele é depreciado e não trata insets. Todas as telas usam `ScreenContainer` (`src/components/ScreenContainer.tsx`), que aplica `useSafeAreaInsets` — o `SafeAreaProvider` fica no `_layout` raiz.
- Build do APK no container (sem EAS): `openjdk-21-jdk-headless` (`JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64`) + Android SDK. O `EAS` exige login (`npx eas-cli@latest whoami` responde `Not logged in`), então no sandbox o caminho é o Gradle local. O plugin `expo-root-project` imprime no começo do build as versões que ele quer (hoje build-tools `37.0.0`, compileSdk `37`, NDK `27.1.12297006`); o AGP baixa o que faltar se as licenças estiverem aceitas (`yes | sdkmanager --licenses`). Sequência: instalar cmdline-tools, `sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0"`, apontar `sdk.dir` em `android/local.properties` (ou `ANDROID_HOME`), `npx expo prebuild --platform android --no-install` quando o `android/` não existir (ele **apaga** a pasta) e `cd android && ./gradlew :app:assembleRelease` (~20-30 min, APK universal em `android/app/build/outputs/apk/release/app-release.apk`). O `android/` é gitignored.
- A versão do app vive em `app.json` (`version` + `android.versionCode`) e precisa ser maior que a da release anterior para instalar por cima. Sem `prebuild`, sincronize `android/app/build.gradle` (`versionCode`/`versionName`) à mão, senão o APK sai com o número antigo.
- Release: tag `android-v<versão>` com o asset `competitiverso-<versão>.apk`; o readme aponta para `releases/latest/download/` e para a tag exata. Publicação pelo `GITHUB_TOKEN` via API (`POST /repos/SteveSilvas/Competitiverso/releases`, depois `POST .../releases/<id>/assets?name=...` com `Content-Type: application/vnd.android.package-archive`); o `gh` CLI não está autenticado no sandbox.
- Textos legais: `TERMOS.md` na raiz e a tela `src/app/privacidade/index.tsx` descrevem o que o app faz hoje (sem coleta, permissões de Bluetooth só no modo online). Recurso novo que mude permissões, dados ou modos de jogo exige atualizar os dois, além do `readme.md`.
- `eas.json`: perfil `development` (dev client, precisa de `expo-dev-client` instalado), `preview` gera APK para instalar no aparelho, `production` gera AAB com `autoIncrement` do `versionCode` (fonte `local`, ou seja, o número é atualizado no `app.json`). Falta `extra.eas.projectId` no `app.json`: o `eas init` cria na primeira build com login.
- `app.json` → `android.blockedPermissions` remove do manifesto o que só vinha de template (`SYSTEM_ALERT_WINDOW` do `@expo/config-plugins`) ou de biblioteca sem uso (`READ`/`WRITE_EXTERNAL_STORAGE` do `expo-file-system`, já que o apelido nativo vai para o cache do app). O `edgeToEdgeEnabled` saiu: no SDK 58 o plugin avisa que o edge-to-edge é obrigatório e a opção não existe mais — quem cuida dos insets é o `ScreenContainer` (`useSafeAreaInsets`), com `SafeAreaProvider` no `_layout.tsx`. `aapt2 dump permissions` no APK é a conferência final.
- Assets da Play Store ficam em `assets/store/` (não vão para o bundle). Screenshots são geradas do build web via CDP (`Emulation.setDeviceMetricsOverride` com 390x693, DPR 3 → 1170x2079, reduzido para 1080x1920, dentro do limite 2:1 do Play). Não use `--window-size` + `--force-device-scale-factor` direto: o Chrome força largura mínima de 500px e a captura sai cortada.

## Web: rolagem e larguras

Duas armadilhas do build web (`expo export -p web`), já tratadas no `src/global.css`:

- O reset do Expo Router injeta `height: 100%` em `html/body/#root` e `overflow: hidden` no body. Com isso quem rola é um container interno e o pull-to-refresh do navegador no celular não dispara. O `global.css` sobrescreve essas regras (com `!important`) para o documento ser o elemento que rola.
- `useWindowDimensions()` retorna `0` no web (e pode continuar em `0` mesmo depois da hidratação), então nada que dimensione layout por JS deve usá-lo. Use `useViewportSize()` (`src/hooks/useViewportSize.ts`), que lê `window.innerWidth/innerHeight` no web, escuta `resize`/`orientationchange` e cai num tamanho de celular padrão quando a medição falha. Larguras responsivas de grid no web continuam em CSS (`.game-card` + media queries em `src/global.css`).
- `className` em `SafeAreaView` (importado de `react-native`) é ignorado no web: o `items-center` não aplica e o conteúdo fica colado à esquerda. O contêiner interno de cada tela usa `self-center` para centralizar em telas largas.
- `className` também não chega ao DOM em `Animated.View` no web: a view animada perde `bg-*`, `px-*` e `rounded-*` e o cartão fica transparente. Anime um `Animated.View` externo (só `style` com `transform`) e deixe as classes NativeWind na `View` interna, como faz o `VictoryModal`.
- Não aninhe `Pressable` dentro de `Pressable` no web. Com `expo export -p web` a hidratação quebra e sobra um nó órfão direto no `body` (o rodapé da home aparecia duplicado por cima dos cards). O card da home é um `View` com um `Pressable` para imagem/título e outro, irmão, para o botão de detalhes.
