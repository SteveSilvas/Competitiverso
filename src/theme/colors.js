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

        // 3. Tipografia
        textPrimary: '#F8FAFC', // texto principal
        textSecondary: '#94A3B8', // texto secundário
};

module.exports = { colors };
