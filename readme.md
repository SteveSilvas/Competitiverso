# 🎲 Competitiverso

**Competitiverso** é um app de jogos de tabuleiro e de cartas para celular e navegador. Cada jogo tem as regras em TypeScript puro (as *engines*), separadas da interface, então a mesma partida roda no Android e na web a partir de um único código (o iOS ainda não tem build assinado).

São **dezessete jogos** — doze deles também com sala local: Bluetooth (Nearby Connections) ou Wi-Fi (TCP direto). Não há cadastro, login, anúncio ou rastreamento: nada sai do aparelho.

---

## 📲 Baixar o app (Android)

[![Baixar o APK](https://img.shields.io/badge/APK-baixar-2ea44f?logo=android&logoColor=white)](https://github.com/SteveSilvas/Competitiverso/releases/latest/download/competitiverso.apk)

**Download direto:** [competitiverso.apk](https://github.com/SteveSilvas/Competitiverso/releases/latest/download/competitiverso.apk) (~130 MB, APK universal)

O APK sai do release com este nome fixo (`competitiverso.apk`), então o link baixa sempre a última versão — a home do app no navegador tem o mesmo link: no desktop é um hexágono ao lado do modo de jogo, com o robô do Android e "Baixar APK" embaixo; no celular é um card largo com o tamanho do arquivo. Todas as versões ficam na página de [Releases](https://github.com/SteveSilvas/Competitiverso/releases).

Como instalar:

1. Baixe o APK direto no celular Android.
2. Autorize a instalação de fontes desconhecidas quando o sistema pedir.
3. Abra o app. Para jogar em dois celulares, escolha **📶 Bluetooth** ou **📶 Rede** no seletor de modo e toque em um jogo.

O APK é assinado com a chave de debug: serve para instalar e testar no aparelho, não para publicar na Play Store. Requer Android 7.0+ com Google Play Services atualizado (o modo Bluetooth usa o Nearby Connections) e não roda no Expo Go. O modo por rede local usa TCP direto e também precisa de development build/APK.

---

## 🎮 Os jogos

| Jogo | No mesmo aparelho | Sala local |
| --- | --- | --- |
| Ludo Clássico | 2 ou 4 jogadores, os assentos vazios são bot | ✅ |
| Dominó | você contra o bot; 2–4 na sala (duplas no 4) | ✅ |
| Damas | bot ou dois jogadores | ✅ |
| Jogo da Velha | bot ou dois jogadores | ✅ |
| Batalha Naval | você contra o bot, frota sorteada | ✅ |
| Xadrez Blitz | bot (pretas) ou dois jogadores | ✅ |
| Pife | você contra o bot; 2–4 na sala | ✅ |
| Tranca | bot ou dois jogadores | ✅ |
| Truco | você contra o bot; 2 ou 4 na sala (duplas no 4) | ✅ |
| Cartas e Cores | bot ou dois jogadores | ✅ |
| 21 (Blackjack) | você contra o dealer | ✅ |
| Jogo da Memória | bot ou dois jogadores, 6 a 15 pares | ✅ |
| Cobrinha | abre solo (uma cobra, com recorde), e o seletor do jogo troca para bot ou dois jogadores na mesma tela; bordas duras ou atravessáveis, lembradas no aparelho | ✅ |
| Ovni | um ou dois aparelhos: segure a tela para subir e desvie das colunas; recolha estrelas de vida (uma por fase), bolhas de sabão (deixam o disco translúcido atravessando colunas por 4 s) e argolas douradas, contadas no canto do campo; escolha a nave e se a partida tem bônus ou é um voo limpo antes de decolar, e continue a última partida salva no aparelho; na sala, cada um voa a própria travessia e quem passa mais colunas vence | ✅ |
| Blocos | solo: encaixe as peças, limpe linhas (a linha pisca e é cortada antes de sair) e bata o recorde | — |
| Navinha | solo: segure a tela para subir e a nave atira sozinha na direção do bico; drones e asteroides chegam pela direita, cada setor pede um número de inimigos e a pontuação vira recorde | — |
| Caixas | solo: as caixas caem e o construtor pula nelas (um bloco por pulo, com a gravidade trazendo ele de volta) e empurra as caixas (para o vazio, a caixa desce e encaixa); linha cheia pisca, é cortada e some; a caixa que cai na cabeça dele explode | — |
| Stop | solo (com recorde) ou 2–4 pessoas no mesmo aparelho, 5 rodadas de 45 s | — |

Cada card da home abre a partida e tem um botão **Ver detalhes** com o resumo das regras e um link externo. As partidas têm placar, aviso de turno e modal de vitória com revanche.

O modo de jogo é escolhido num único botão, com ícone e texto, que abre um modal de hexágonos (na Cobrinha a borda do tabuleiro, duras ou atravessáveis, fica no botão ao lado, com o rótulo "Bordas" embaixo: caixa com zigue-zague quando bater na borda encerra a partida e caixa pontilhada quando a cobra atravessa, e ela tem modal próprio): **🤖 Contra o bot**, **🐍 Solo** (uma cobra só na Cobrinha, um poço só nos Blocos e nas Caixas, uma nave só na Navinha, uma pessoa no Stop), **👥 Versus** (duas pessoas no mesmo aparelho), **📶 Sala Bluetooth** e **📶 Rede local** (mesmo Wi-Fi: o convidado procura a sala na rede ou abre o link do convite, sem digitar IP). Na home o seletor e o perfil ficam em dois hexágonos no canto superior direito; o seletor é o da esquerda (ícone do modo e nome curto embaixo) e o perfil é o da direita (iniciais e apelido truncado). No navegador de desktop há um terceiro hexágono entre os dois, o do APK (`ApkHexButton`), com o ícone de download dentro e o robô verde do Android junto do texto "Baixar APK" embaixo. A escolha da home vale para qualquer jogo do catálogo — escolhendo sala Bluetooth ou rede local, tocar em qualquer card abre o lobby daquele jogo; escolhendo versus, o jogo abre direto em dois jogadores. A exceção é a Cobrinha, que abre sempre solo (como o Ovni e as Caixas): o modo de fora não entra nela, só a troca feita no seletor do próprio jogo. O mesmo botão aparece no topo de cada partida e também no lobby local, então dá para trocar de modo sem voltar para a home. Modos que o jogo ainda não tem aparecem desligados, com a explicação.

---

## ✨ O que o app faz hoje

* **Dezesseis jogos completos**, cada um com motor próprio em `src/engines/<jogo>/<jogo>Engine.ts` — funções puras, sem React, testáveis isoladamente.
* **Seletor de modo de jogo** (`src/components/GameModePicker.tsx` + `src/constants/gameModes.ts`): o mesmo botão com ícone e texto, e o mesmo modal de hexágonos, na home, no topo de cada partida e no lobby local. Bluetooth e rede local entram pela rota `/<jogo>/online`; os modos locais chegam à tela de partida por `?mode=bot|versus`.
* **Configuração antes de começar** (`src/components/GameSetupModal.tsx`): um modal reutilizável com carrossel de opções (arte, nome e dica), setas e botão que trava a escolha. No Ovni ele abre antes de decolar para escolher a nave entre as quatro artes (`src/constants/ovniShips.ts`) e ligar ou desligar os bônus coletáveis (voo limpo), e o hexágono ao lado do título reabre a escolha no meio da partida. Na Cobrinha ele escolhe as bordas, aberto pelo hexágono ao lado do modo de jogo (`src/components/CobrinhaBorders.tsx`), com uma miniatura do tabuleiro no lugar da arte; o botão em si é o mesmo hexágono de 42 px dos outros controles, pintado na cor da regra em uso, com um ícone SVG (`BorderIcon`, caixa sólida com zigue-zague ou pontilhada) dentro e o rótulo "Bordas" embaixo. Qualquer jogo pode usá-lo: basta passar `options`, `selectedId`, `onSelect` e `onConfirm`.
* **Perfil local** (`src/app/perfil/index.tsx` + `src/components/ProfileButton.tsx`): o apelido da sessão vira as iniciais e o nome curto no topo da home; a tela de perfil edita o mesmo nome usado na sala local, sem conta e sem servidor.
* **Ranking local e histórico** (`src/app/ranking/index.tsx`): cada partida contra o bot ou pela sala local entra no histórico com jogo, resultado, modo e data. O ranking mostra aproveitamento, vitórias/derrotas/empates por jogo e as últimas partidas; tudo fica no aparelho e pode ser apagado em *Limpar histórico e recordes*. Partidas versus no mesmo aparelho não entram. O modo solo também não entra no histórico: ele guarda o **recorde** (maior pontuação) de cada jogo solo, mostrado no topo do ranking e na própria tela do jogo.
* **Modo sala local** em quatorze dos dezoito jogos (Blocos, Caixas, Stop e Navinha são só no mesmo aparelho): um aparelho é anfitrião e os outros convidados (a sala aceita até 4 aparelhos no total, com até quatro jogadores no ludo, no pife, no dominó em dupla e no truco em quartetos), sem pareamento, sem internet e sem servidor. No Bluetooth, a descoberta usa o Nearby Connections; na rede local, o anfitrião abre um servidor TCP e mostra o IP e o link do convite; o convidado toca em **Procurar salas na rede** (a varredura acha o anfitrião sozinha), abre o link ou, se preferir, digita IP + código. O anfitrião é a autoridade — ele valida a jogada e devolve o estado; nos jogos com informação escondida (dominó, truco, pife, tranca, cartas e cores, 21, batalha naval e memória) o convidado recebe só a própria mão ou os próprios navios. Quem sai da tela do jogo, ou não volta nos 90 segundos de reconexão, encerra a partida por W.O.; as outras telas mostram o aviso e voltam para a sala.
* **Layout responsivo**: grade de 2 colunas no celular, 3 no tablet e 4 no desktop, com tabuleiros que se ajustam à tela.
* **Tema escuro** com a paleta em `src/theme/colors.js` e classes NativeWind/Tailwind.
* **Sem coleta de dados**: o estado das partidas vive na memória e é descartado ao sair da tela; o apelido e o histórico local ficam no aparelho. Detalhes na [Política de Privacidade](src/app/privacidade/index.tsx) e nos [Termos de Uso](TERMOS.md).
* **Versão web** servida como arquivos estáticos por Docker + Nginx, com as mesmas telas do app. Os modos de sala local são exclusivos dos apps nativos: Bluetooth só no Android (Nearby Connections) e rede local no Android/iOS (TCP) — no navegador os cartões de rede nem aparecem, sobram bot e versus.

O modo de sala local está implementado, mas ainda falta validar o rádio e o TCP em dois aparelhos reais. Ver o [roadmap](#-roadmap).

---

## 🧱 Arquitetura

```text
competitiverso/
├── src/
│   ├── app/                    # Rotas do Expo Router — cada pasta é uma tela
│   │   ├── _layout.tsx         # Layout raiz (carrega o global.css)
│   │   ├── index.tsx           # Home: grade de jogos + modal de detalhes
│   │   ├── perfil/             # Perfil local (apelido)
│   │   ├── ranking/            # Ranking local e histórico de partidas
│   │   ├── ajuda/              # Ajuda da sala local
│   │   ├── privacidade/        # Política de privacidade
│   │   └── <jogo>/
│   │       ├── index.tsx       # Partida no aparelho (bot e/ou dois jogadores)
│   │       └── online.tsx      # Partida por Bluetooth ou rede local (lobby + tabuleiro)
│   ├── engines/<jogo>/         # Regras puras de cada jogo, sem React
│   ├── net/                    # Camada de sala local
│   │   ├── nearby.ts           # Stub do web (sem a lib nativa)
│   │   ├── nearby.native.ts    # Bluetooth (Nearby Connections)
│   │   ├── lan.ts              # Stub do web
│   │   ├── lan.native.ts       # Wi-Fi local (TCP direto)
│   │   ├── lanDiscovery.ts     # Varredura da rede, probe da sala e deep link
│   │   ├── room/               # Sala que sobrevive à navegação (provider + protocolo)
│   │   │   ├── RoomProvider.tsx
│   │   │   ├── roomTypes.ts    # Mensagens e transições puras da sala
│   │   │   └── useRoomGame.ts  # Liga a tela do jogo à sala
│   │   ├── <jogo>Protocol.ts   # Mensagens e validação de cada jogo
│   │   └── seatText.ts         # Troca "Você"/"Bot" pelo nome do oponente
│   ├── components/             # Tabuleiros, mãos, HUD, lobby, modais
│   ├── constants/              # Catálogo, textos de detalhes e modos de jogo
│   ├── hooks/                  # useViewportSize
│   └── theme/colors.js         # Paleta única do app
├── assets/images/              # Ícones, logo e arte dos cards
├── assets/store/               # Ícone 512×512, feature graphic e capturas do Play
├── Dockerfile / nginx.conf     # Build da versão web
├── eas.json                    # Perfis de build (preview = APK, production = AAB)
└── app.json                    # Configuração do Expo (versão, package, plugins)
```

Stack: React Native 0.88 + Expo SDK 58 + Expo Router + NativeWind/Tailwind + TypeScript. O Bluetooth usa `expo-nearby-connections` (Google Nearby Connections, topologia `P2P_STAR`); a rede local usa `react-native-tcp-socket` e `expo-network` para descobrir o IP do anfitrião. No ludo a sala aceita 2 a 4 participantes: com 3, o quarto assento é de um bot rodado pelo anfitrião.

### Como um jogo novo entra no app

1. Motor em `src/engines/<jogo>/<jogo>Engine.ts` com estado serializável e funções puras (`createX`, `applyMove`, `isGameOver`...).
2. Componentes visuais em `src/components/` (tabuleiro e mão), usados tanto na tela local quanto na online.
3. Tela local em `src/app/<jogo>/index.tsx` com o `GameModeSelector`; os modos Bluetooth e rede local levam para `/<jogo>/online`.
4. Protocolo em `src/net/<jogo>Protocol.ts` (o anfitrião valida e devolve o estado ou a `VIEW` do assento) e tela `src/app/<jogo>/online.tsx` usando `useRoomGame` + `RoomGate` + `BluetoothHeader`; o transporte (Bluetooth ou TCP) é escolhido antes e o protocolo não muda.
5. Entrada em `src/constants/games.ts` e texto em `src/constants/gameDetails.ts`.

---

## 🛠️ Desenvolvimento

Requisitos: Node 22+. Para o app nativo é preciso um development build — o Expo Go não tem os módulos nativos do Bluetooth nem do TCP.

```bash
npm install
npm start              # Expo (QR code / dev server)
npm run web            # versão web no navegador
npm run android        # build e execução local no Android
npm run lint           # ESLint (expo lint)
npx tsc --noEmit       # checagem de tipos
npx expo-doctor        # diagnóstico de dependências e config
npm run test:e2e       # build web + testes de ponta a ponta (Playwright)
```

---

## 📦 Build do APK

**Pela nuvem (EAS)** — precisa de conta Expo autenticada (`npx eas-cli@latest login`):

```bash
npx eas-cli@latest build --profile preview --platform android
```

Os perfis do `eas.json`: `development` (dev client, `internal`), `preview` (APK com `distribution: internal`) e `production` (AAB com `autoIncrement` do `versionCode`). O `development` só funciona depois de `npx expo install expo-dev-client`.

**Publicar na Play Store (AAB)** — a conta é sua, o `eas.json` já está pronto:

```bash
npx eas-cli@latest login
npx eas-cli@latest init                                  # primeira vez: grava extra.eas.projectId no app.json
npx eas-cli@latest build --profile production --platform android
npx eas-cli@latest submit --platform android             # opcional: manda para a faixa interna
```

O `production` assina com a keystore que o EAS guarda (a primeira build oferece gerar uma) e sobe o `versionCode` sozinho. Os assets da ficha já estão em `assets/store/`: `icon-512.png` (512×512, opaco), `feature-graphic-1024x500.png` e seis capturas 1080×1920. O ícone do launcher vem de `assets/images/` via `app.json`.

**Local, sem conta Expo** — precisa de JDK 17+ e do Android SDK (a plataforma, as build-tools e o NDK que o projeto pedir; o Gradle baixa o que faltar):

```bash
npx expo prebuild --platform android      # gera/atualiza a pasta android/
cd android
./gradlew :app:assembleRelease            # APK em app/build/outputs/apk/release/
```

A pasta `android/` é gerada (Continuous Native Generation) e está no `.gitignore`: não edite à mão, configure em `app.json`. A versão fica em `app.json` (`version` e `android.versionCode`) e precisa ser maior que a anterior para instalar por cima.

---

## 🌐 Versão web com Docker

```bash
docker build -t competitiverso .
docker run --rm -p 8080:80 competitiverso
```

O `Dockerfile` roda `npx expo export -p web` e serve o resultado com Nginx, com fallback para `index.html` nas rotas do Expo Router.

### Deploy no Coolify

O deploy da versão web é automático: quando os testes e2e da `main` passam, o workflow **Deploy no Coolify** chama a API do Coolify, que builda este `Dockerfile` e troca o container. Push vermelho no CI não chega em produção.

Para ligar no seu painel, cadastre três secrets do repositório (Settings → Secrets and variables → Actions):

| Secret | O que é |
| --- | --- |
| `COOLIFY_URL` | endereço do painel, sem barra no fim (`https://coolify.exemplo.com`) |
| `COOLIFY_APP_UUID` | UUID da aplicação — aparece na URL dela e no *Deploy Webhook* |
| `COOLIFY_TOKEN` | API token do Coolify (*Keys & Tokens → API tokens*) |

Opcional: `COOLIFY_APP_URL`, o endereço público do app; depois do deploy o workflow confere se ele responde 200.

Se a aplicação estiver com *Auto Deploy* ligado no Coolify, desligue — os dois caminhos juntos buildam duas vezes por push. Para deployar em todo push, sem esperar os testes, troque o `on:` de `.github/workflows/deploy-coolify.yml` por `push: branches: [main]`. O modo manual e os detalhes ficam no [AGENTS.md](AGENTS.md).

---

## 📡 Como funciona a sala local (Bluetooth ou Wi-Fi)

1. Na home, escolher **Sala Bluetooth** ou **Rede local** abre o modal. No Bluetooth, um aparelho toca em **Criar sala** e mostra um código de 4 dígitos; os outros digitam o código e entram. Na rede local, o anfitrião mostra o IP e o link do convite; no outro celular, **Procurar salas na rede** encontra a sala sozinho (o IP e o código continuam aceitos para quem preferir digitar), todos no mesmo Wi-Fi.
2. A sala fica aberta enquanto o app estiver aberto, mesmo trocando de tela. O modal mostra quem está dentro e o botão **Adicionar membro**.
3. O primeiro que abrir um jogo avisa a sala (aparece "Jogador 2 entrou em Damas") e a tela fica em "Aguardando a sala"; o jogo começa quando todos os participantes entrarem nele.
4. Cada jogada do convidado vira uma mensagem (`MOVE`, `PLAY`, `DRAW`, `ATTACK`, `ROLL`...) com a versão do protocolo. O anfitrião valida contra o motor e responde com o estado — ou com a `VIEW` do assento, quando há informação escondida.
5. **Encerrar sala** (anfitrião) ou **Sair da sala** desfaz a conexão.

Dentro do app, o modal da sala tem o link **Como funciona**, que abre `/ajuda` com este passo a passo; a home repete o link no rodapé.

Se a conexão cair, no Bluetooth o app tenta reconectar sozinho até 3 vezes; na rede local, o botão **Reconectar** volta pelo mesmo IP. Em ambos, o anfitrião guarda o assento por 90 segundos.

Detalhes de implementação e armadilhas ficam no [AGENTS.md](AGENTS.md).

---

## 🚀 Publicação automatizada

A versão do app fica em `app.json` (`version` + `android.versionCode`). Para preparar um bump local sem publicar:

```bash
npm run version:bump patch
```

Para publicar, use **Actions → Release Android APK → Run workflow**, escolha `patch`, `minor` ou `major` e rode a partir da `main`. O workflow incrementa a versão no `app.json`, roda TypeScript e lint, gera o projeto Android, compila o APK, commita a versão e publica a release `android-v<versão>` com o APK anexado em dois nomes: `competitiverso-<versão>.apk` (histórico) e `competitiverso.apk` (link fixo usado pelo readme e pelo botão da home).

---

## 🗺️ Roadmap

* Validar o modo por rede local em dois aparelhos reais (Android/iOS): varredura da rede, link do convite e reconexão pelo mesmo IP.
* Mais jogos no catálogo, seguindo o passo a passo acima.
* Build iOS assinado e publicação na Play Store.

---

## 📄 Documentos

* [Termos de Uso](TERMOS.md)
* [Política de Privacidade](src/app/privacidade/index.tsx) — também disponível no app, no rodapé da home
* [AGENTS.md](AGENTS.md) — convenções e memória técnica do projeto

---

## 📜 Licença

MIT. O texto está em [LICENSE](LICENSE).
