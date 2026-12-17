# 🎲 Competitiverso

**Competitiverso** é um ecossistema modular de jogos de tabuleiro e mesa competitivos, projetado para rodar de forma multiplataforma a partir de uma única base de código. 

A arquitetura isola as regras de cada jogo (engines em TypeScript puro) da camada de interface, permitindo publicar tanto versões **Web/Desktop (via Docker)** quanto aplicativos **Mobile nativos (Android e iOS)**.

---

## 🚀 Arquitetura e Stack Tecnológica

* **Core & Interface:** [React Native](https://reactnative.dev) + [Expo](https://expo.dev) (TypeScript)
* **Animações e Gestos:** React Native Reanimated & Gesture Handler
* **Web / Desktop:** Expo Web empacotado com **Docker + Nginx** (suporte a PWA)
* **Mobile (Lojas Oficiais):** Build e deploy automatizados via **EAS (Expo Application Services)**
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
