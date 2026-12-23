import {
        DEALER_STANDS_ON,
        VINTE_UM_MATCH_POINTS,
        VinteUmCard,
        VinteUmState,
        cardLabel,
        cardValue,
        createDeck,
        createVinteUmState,
        dealerStep,
        handTotal,
        isNatural,
        isRedSuit,
        playerHit,
        playerStand,
        startNextRound,
        suitSymbol,
} from './vinteUmEngine';

const card = (rank: string, suit: VinteUmCard['suit'] = 'COPAS'): VinteUmCard => ({
        id: `${rank}-${suit}`,
        rank,
        suit,
});

/** Estado com mãos e monte controlados; o topo do monte é o último item. */
function table(overrides: Partial<VinteUmState> = {}): VinteUmState {
        return {
                deck: [],
                playerHand: [],
                dealerHand: [],
                phase: 'PLAYER',
                playerScore: 0,
                dealerScore: 0,
                draws: 0,
                round: 1,
                roundResult: null,
                matchWinner: null,
                lastAction: '',
                ...overrides,
        };
}

describe('vinteUmEngine', () => {
        describe('cartas', () => {
                it('vale 11 no ás, 10 nas figuras e o número nas demais', () => {
                        expect(cardValue(card('A'))).toBe(11);
                        expect(['J', 'Q', 'K'].map((rank) => cardValue(card(rank)))).toEqual([10, 10, 10]);
                        expect(cardValue(card('7'))).toBe(7);
                });

                it('conta o ás como 1 quando a mão estoura', () => {
                        expect(handTotal([card('A'), card('A')])).toEqual({ total: 12, soft: true });
                        expect(handTotal([card('A'), card('K')])).toEqual({ total: 21, soft: true });
                        expect(handTotal([card('A'), card('K'), card('Q')])).toEqual({ total: 21, soft: false });
                        expect(handTotal([card('K'), card('Q'), card('Q')])).toEqual({ total: 30, soft: false });
                });

                it('identifica 21 na mão de duas cartas', () => {
                        expect(isNatural([card('A'), card('Q')])).toBe(true);
                        expect(isNatural([card('7'), card('7'), card('7')])).toBe(false);
                        expect(isNatural([card('K'), card('A')])).toBe(true);
                        expect(isNatural([card('K'), card('9')])).toBe(false);
                });

                it('desenha símbolo e nome da carta', () => {
                        expect(suitSymbol('OUROS')).toBe('♦');
                        expect(suitSymbol('PAUS')).toBe('♣');
                        expect(cardLabel(card('A', 'ESPADAS'))).toBe('A♠');
                        expect(isRedSuit('COPAS')).toBe(true);
                        expect(isRedSuit('PAUS')).toBe(false);
                });
        });

        describe('createDeck', () => {
                it('monta as 52 cartas sem repetir', () => {
                        const deck = createDeck();

                        expect(deck).toHaveLength(52);
                        expect(new Set(deck.map((item) => item.id)).size).toBe(52);
                });
        });

        describe('createVinteUmState', () => {
                it('distribui duas cartas para cada lado', () => {
                        const state = createVinteUmState();

                        expect(state.playerHand).toHaveLength(2);
                        expect(state.dealerHand).toHaveLength(2);
                        expect(state.deck).toHaveLength(48);
                        expect(state.round).toBe(1);
                        expect(state.playerScore).toBe(0);
                        expect(state.matchWinner).toBeNull();
                });
        });

        describe('playerHit', () => {
                it('compra e continua a vez', () => {
                        const state = table({ playerHand: [card('10'), card('5')], deck: [card('2')] });
                        const next = playerHit(state);

                        expect(handTotal(next.playerHand).total).toBe(17);
                        expect(next.phase).toBe('PLAYER');
                        expect(next.playerHand).toHaveLength(3);
                        expect(next.deck).toHaveLength(0);
                });

                it('estourou: a banca leva a rodada', () => {
                        const state = table({ playerHand: [card('10'), card('5')], deck: [card('K')] });
                        const next = playerHit(state);

                        expect(next.phase).toBe('ROUND_END');
                        expect(next.roundResult).toBe('DEALER');
                        expect(next.dealerScore).toBe(1);
                        expect(next.lastAction).toContain('estourou');
                });

                it('chegar a 21 passa a vez para a banca', () => {
                        const state = table({ playerHand: [card('10'), card('5')], deck: [card('6')] });
                        const next = playerHit(state);

                        expect(next.phase).toBe('DEALER');
                        expect(next.lastAction).toContain('21');
                });

                it('recusa compra quando não é a vez do jogador', () => {
                        const state = table({ phase: 'DEALER', playerHand: [card('10')], deck: [card('2')] });

                        expect(playerHit(state)).toBe(state);
                });
        });

        describe('playerStand', () => {
                it('entrega a vez para a banca', () => {
                        const state = table({ playerHand: [card('10'), card('8')] });
                        const next = playerStand(state);

                        expect(next.phase).toBe('DEALER');
                        expect(next.lastAction).toContain('parou');
                });

                it('recusa parar fora da fase do jogador', () => {
                        const state = table({ phase: 'ROUND_END' });

                        expect(playerStand(state)).toBe(state);
                });
        });

        describe('dealerStep', () => {
                it('compra enquanto está abaixo de 17', () => {
                        const state = table({
                                phase: 'DEALER',
                                dealerHand: [card('10'), card('5')],
                                deck: [card('2')],
                        });
                        const next = dealerStep(state);

                        expect(dealerStep(state).dealerHand).toHaveLength(3);
                        expect(handTotal(next.dealerHand).total).toBe(17);
                });

                it('estourando, o jogador vence', () => {
                        const state = table({
                                phase: 'DEALER',
                                dealerHand: [card('10'), card('5')],
                                playerHand: [card('10'), card('2')],
                                deck: [card('K')],
                        });
                        const next = dealerStep(state);

                        expect(next.roundResult).toBe('PLAYER');
                        expect(next.playerScore).toBe(1);
                });

                it('para em 17 e compara com o jogador', () => {
                        const wins = dealerStep(
                                table({ phase: 'DEALER', dealerHand: [card('10'), card('7')], playerHand: [card('10'), card('9')] })
                        );
                        const loses = dealerStep(
                                table({ phase: 'DEALER', dealerHand: [card('10'), card('7')], playerHand: [card('10'), card('6')] })
                        );
                        const pushes = dealerStep(
                                table({ phase: 'DEALER', dealerHand: [card('10'), card('7')], playerHand: [card('9'), card('8')] })
                        );

                        expect(DEALER_STANDS_ON).toBe(17);
                        expect(wins.roundResult).toBe('PLAYER');
                        expect(loses.roundResult).toBe('DEALER');
                        expect(pushes.roundResult).toBe('DRAW');
                        expect(pushes.draws).toBe(1);
                });

                it('recusa jogar fora da fase da banca', () => {
                        const state = table({ dealerHand: [card('10'), card('5')], deck: [card('2')] });

                        expect(dealerStep(state)).toBe(state);
                });
        });

        describe('placar', () => {
                it('fecha a partida ao chegar em 5 pontos', () => {
                        const state = table({
                                phase: 'DEALER',
                                dealerHand: [card('10'), card('7')],
                                playerHand: [card('10'), card('9')],
                                playerScore: VINTE_UM_MATCH_POINTS - 1,
                        });
                        const next = dealerStep(state);

                        expect(next.matchWinner).toBe('PLAYER');
                        expect(next.phase).toBe('MATCH_END');
                });

                it('não soma ponto em empate', () => {
                        const state = table({
                                phase: 'DEALER',
                                dealerHand: [card('10'), card('7')],
                                playerHand: [card('9'), card('8')],
                        });
                        const next = dealerStep(state);

                        expect(next.playerScore).toBe(0);
                        expect(next.dealerScore).toBe(0);
                });
        });

        describe('startNextRound', () => {
                it('abre a rodada seguinte com cartas novas', () => {
                        const state = table({ phase: 'ROUND_END', round: 2, playerScore: 3, deck: [card('2')] });
                        const next = startNextRound(state);

                        expect(next.round).toBe(3);
                        expect(next.playerHand).toHaveLength(2);
                        expect(next.dealerHand).toHaveLength(2);
                        expect(next.playerScore).toBe(3);
                        expect(next.roundResult).toBeNull();
                });

                it('recarrega o monte quando sobra pouca carta', () => {
                        const state = table({ phase: 'ROUND_END', deck: [card('2'), card('3')] });

                        expect(startNextRound(state).deck.length).toBeGreaterThan(40);
                });

                it('recusa fora do fim de rodada', () => {
                        const state = table({ phase: 'PLAYER' });

                        expect(startNextRound(state)).toBe(state);
                });
        });
});
