# 🎲 Competitiverso

**Competitiverso** é um ecossistema modular de jogos de tabuleiro e mesa competitivos, projetado para rodar de forma multiplataforma a partir de uma única base de código. 

A arquitetura isola as regras de cada jogo (engines em TypeScript puro) da camada de interface, permitindo publicar tanto versões **Web/Desktop (via Docker)** quanto aplicativos **Mobile nativos (Android e iOS)**.

---

## 📲 Baixar o app (Android)

[![Baixar o APK](https://img.shields.io/badge/APK-baixar-2ea44f?logo=android&logoColor=white)](https://github.com/SteveSilvas/Competitiverso/releases/latest/download/competitiverso-1.0.1.apk)

**Download direto:** [competitiverso-1.0.1.apk](https://github.com/SteveSilvas/Competitiverso/releases/download/android-v1.0.1/competitiverso-1.0.1.apk) (~109 MB, APK universal)

Todas as versões ficam na página de [Releases](https://github.com/SteveSilvas/Competitiverso/releases).

Como instalar:

1. Baixe o APK direto no celular Android.
2. Autorize a instalação de fontes desconhecidas quando o sistema pedir.
3. Abra o app. Para jogar em dois celulares, use **📶 Online** dentro de Damas, Dominó, Jogo da Velha ou Truco.

O APK é assinado com a chave de debug: serve para instalar e testar no aparelho, não para publicar na Play Store. Requer Android 7.0+ com Google Play Services atualizado (o modo Bluetooth usa Nearby Connections) e não roda no Expo Go.

---

## 🚀 Arquitetura e Stack Tecnológica

* **Core & Interface:** [React Native](https://reactnative.dev) + [Expo](https://expo.dev) (TypeScript)
* **Animações e Gestos:** React Native Reanimated & Gesture Handler
* **Web / Desktop:** Expo Web empacotado com **Docker + Nginx** (suporte a PWA)
* **Mobile (Lojas Oficiais):** Build e deploy automatizados via **EAS (Expo Application Services)**
* **Multiplayer por Bluetooth:** Google Nearby Connections via `expo-nearby-connections` — todos os dez jogos do catálogo (ludo, dominó, damas, jogo da velha, batalha naval, xadrez, pife, truco, uno e 21) com dois celulares, cada um na própria tela e vendo só a própria mão, sem internet
* **Multiplayer (Planejado/Em desenvolvimento):** Node.js + Socket.io em container isolado

---

## 📁 Estrutura do Projeto

```text
competitiverso/
├── src/
│   ├── app/              # Rotas e telas (Lobby, Seleção de Jogos, Tabuleiro, Perfil)
│   ├── engines/          # Regras puras dos jogos (sem dependência de UI)
│   │   ├── ludo/         # Lógica de tabuleiro, dados, capturas e vitória
│   │   └── domino/       # Lógica de mesa, encaixe de peças e contagem
│   ├── components/       # Componentes visuais reutilizáveis (HUD, dados, avatares)
│   └── services/         # Conexão multiplayer, armazenamento local e áudio
├── docker/               # Dockerfiles e configurações do Nginx
├── app.json              # Configurações nativas do Expo (ícones, splash, bundle ID)
└── package.json
```
