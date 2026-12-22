/**
 * Paleta do Competitiverso — fonte única de verdade.
 * Consumida pelo tailwind.config.js (classes utilitárias) e pelo app (StyleSheet, StatusBar, etc).
 */
const colors = {
        // 1. Fundos e superfícies (base espacial suave)
        spaceDeep: '#111318', // fundo mais profundo (telas imersivas)
        spaceBg: '#151922', // fundo principal
        surface: '#1F2533', // cards e superfícies
        border: '#2E3648', // bordas sutis

        // 2. Tons pastéis (identidade e jogos)
        pastelMint: '#A7F3D0', // status "Jogar", notificações positivas, peões
        pastelLavender: '#C4B5FD', // cor principal da marca, destaques, anéis orbitais
        pastelPeach: '#FDBA74', // dado, alertas amigáveis, jogador 1
        pastelSky: '#93C5FD', // links, detalhes secundários, jogador 2
        pastelRose: '#F9A8D4', // destaques especiais, jogador 3
        pastelCoral: '#F4A29E', // acento extra (alertas suaves)
        pastelLilac: '#DCD3FF', // acento extra (superfícies lilás)

        // 2b. Tabuleiro de xadrez
        boardLight: '#DCD3FF', // casas claras
        boardDark: '#8578C4', // casas escuras

        // 2c. Volume das peças (sombra, aro e brilho)
        pieceShadow: 'rgba(0, 0, 0, 0.55)', // sombra projetada no tabuleiro
        pieceEdge: 'rgba(0, 0, 0, 0.22)', // aro interno e contorno da face
        pieceGloss: 'rgba(255, 255, 255, 0.42)', // reflexo superior
        pieceGlow: 'rgba(255, 255, 255, 0.38)', // halo de peça selecionada
        pieceKingGlow: 'rgba(253, 186, 116, 0.5)', // brilho da dama promovida
        pieceCaptureGlow: 'rgba(249, 168, 212, 0.55)', // halo de peça que pode capturar
        coralDeep: '#B8706C', // espessura do disco coral
        mintDeep: '#5FAE8E', // espessura do disco menta

        // 2d. Resultado da partida
        win: '#5EE39B', // vitória contra o bot
        loss: '#F87171', // derrota contra o bot

        // 2e. Cartas e Cores (quatro naipes funcionais, com paleta própria)
        cartaCoral: '#F97066',
        cartaTurquesa: '#2DD4BF',
        cartaAmbar: '#FBBF24',
        cartaIndigo: '#818CF8',
        cartaBase: '#0F172A', // fundo escuro das cartas
        cartaCoringa: '#1E293B', // fundo das cartas coringa
        cartaTexto: '#F8FAFC', // símbolos e números

        // 3. Tipografia
        textPrimary: '#F8FAFC', // texto principal
        textSecondary: '#94A3B8', // texto secundário
};

module.exports = { colors };
