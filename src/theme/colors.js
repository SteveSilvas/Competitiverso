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

        // 2f. Chamas do Ovni. A prata queima no azul de gás (o efeito original);
        // branco, neon e vermelho queimam na própria cor da nave. `halo` é o
        // brilho difuso embaixo do disco, `pluma` a chama externa e `nucleo` o
        // miolo claro — todas as listas terminam transparentes na ponta.
        chamaGas: {
                halo: '#38bdf8', // azul-celeste com o motor ligado
                haloApagado: '#0284c7', // azul profundo com o motor solto
                pluma: [
                        'rgba(186, 230, 253, 0.85)',
                        'rgba(56, 189, 248, 0.45)',
                        'rgba(2, 132, 199, 0.12)',
                        'rgba(2, 132, 199, 0)',
                ],
                nucleo: ['rgba(255, 255, 255, 0.9)', 'rgba(125, 211, 252, 0.4)', 'rgba(56, 189, 248, 0)'],
        },
        chamaBranco: {
                halo: '#f1f5f9',
                haloApagado: '#94a3b8',
                pluma: [
                        'rgba(255, 255, 255, 0.9)',
                        'rgba(226, 232, 240, 0.5)',
                        'rgba(148, 163, 184, 0.14)',
                        'rgba(148, 163, 184, 0)',
                ],
                nucleo: ['rgba(255, 255, 255, 0.95)', 'rgba(241, 245, 249, 0.45)', 'rgba(203, 213, 225, 0)'],
        },
        chamaVermelho: {
                halo: '#f87171',
                haloApagado: '#b91c1c',
                pluma: [
                        'rgba(255, 235, 235, 0.9)',
                        'rgba(248, 113, 113, 0.52)',
                        'rgba(220, 38, 38, 0.18)',
                        'rgba(220, 38, 38, 0)',
                ],
                nucleo: ['rgba(255, 245, 245, 0.92)', 'rgba(254, 202, 202, 0.46)', 'rgba(248, 113, 113, 0)'],
        },
        chamaRosa: {
                halo: 'rgba(244, 114, 182, 0.35)',
                haloApagado: 'rgba(244, 114, 182, 0.12)',
                // Saída → ponta transparente.
                pluma: ['#F9A8D4', '#EC4899', 'rgba(219, 39, 119, 0.55)', 'rgba(219, 39, 119, 0)'],
                // Miolo claro → transparente.
                nucleo: ['#FFF1F7', '#F9A8D4', 'rgba(249, 168, 212, 0)'],
        },
        chamaNeon: {
                halo: '#e879f9',
                haloApagado: '#a855f7',
                pluma: [
                        'rgba(250, 232, 255, 0.88)',
                        'rgba(232, 121, 249, 0.5)',
                        'rgba(126, 34, 206, 0.14)',
                        'rgba(126, 34, 206, 0)',
                ],
                nucleo: ['rgba(255, 255, 255, 0.92)', 'rgba(245, 208, 254, 0.45)', 'rgba(232, 121, 249, 0)'],
        },

        // 2g. Bônus do Ovni: estrela de vida, bolha de sabão e argolas douradas
        bonusStar: '#FDE047', // corpo da estrela de vida
        bonusStarEdge: '#B45309', // contorno que separa a estrela do céu
        bonusRing: '#FBBF24', // aro da argola
        bonusRingDeep: '#B45309', // sombra do aro
        bonusRingLight: '#FEF3C7', // reflexo do aro
        bonusBubbleBody: 'rgba(191, 219, 254, 0.22)', // miolo translúcido da bolha
        bonusBubbleRim: 'rgba(224, 242, 254, 0.85)', // borda de sabão
        bonusBubbleLight: 'rgba(255, 255, 255, 0.9)', // brilho da bolha

        // 2h. Navinha: nave vista de cima, tiros e inimigos do setor
        navinhaCeuAlto: '#070B18', // fundo do campo, quase preto
        navinhaCeuBaixo: '#1E1B4B', // nebulosa índigo no canto oposto
        navinhaCasco: '#E2E8F0', // fuselagem da nave
        navinhaCascoSombra: '#64748B', // contorno que separa a nave do fundo
        navinhaAsa: '#38BDF8', // asas varridas
        navinhaCabine: '#7DD3FC', // cabine e olho do drone
        navinhaLaser: '#FDE047', // tiro e boca do canhão
        navinhaLaserNucleo: '#FFFBEB', // miolo claro do tiro
        navinhaInimigo: '#F472B6', // casco do drone
        navinhaInimigoEscuro: '#831843', // contorno do drone
        navinhaRocha: '#6B7280', // asteroide
        navinhaRochaEscura: '#374151', // crateras e sombra do asteroide

        // 3. Tipografia
        textPrimary: '#F8FAFC', // texto principal
        textSecondary: '#94A3B8', // texto secundário
};

module.exports = { colors };
