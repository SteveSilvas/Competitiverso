import {
        PIFE_COMBOS_REQUIRED,
        PIFE_HAND_SIZE,
        PIFE_MAX_TURNS,
        PifeCard,
        PifeState,
        PifeSuit,
        cardLabel,
        chooseBotDiscard,
        chooseBotDraw,
        createInitialPifeState,
        createPifeDeck,
        discardCard,
        drawFromDeck,
        findCombos,
        handValue,
        isWinningHand,
        startNextHand,
        takeFromDiscard,
} from './pifeEngine';

const card = (rank: number, suit: PifeSuit): PifeCard => ({ id: `${rank}-${suit}`, rank, suit });
const SUITS: PifeSuit[] = ['OUROS', 'ESPADAS', 'COPAS', 'PAUS'];

/** Nove cartas em três trincas: a mão vencedora canônica. */
function winningHand(): PifeCard[] {
        return [
                ...[1, 2, 3].flatMap((rank) => [card(rank, 'OUROS'), card(rank, 'ESPADAS'), card(rank, 'COPAS')]),
        ];
}

/** Nove cartas sem nenhuma combinação. */
function losingHand(): PifeCard[] {
        return [card(1, 'OUROS'), card(4, 'OUROS'), card(7, 'OUROS'), card(10, 'OUROS'), card(13, 'OUROS')].concat([
                card(2, 'COPAS'),
                card(5, 'COPAS'),
                card(8, 'COPAS'),
                card(11, 'COPAS'),
        ]);
}

function table(overrides: Partial<PifeState> = {}): PifeState {
        return {
                deck: [card(13, 'PAUS'), card(12, 'PAUS')],
                discard: [card(9, 'PAUS')],
                playerHand: losingHand(),
                botHand: losingHand(),
                turn: 'PLAYER',
                phase: 'DRAW',
                playerWins: 0,
                botWins: 0,
                winner: null,
                winReason: '',
                lastAction: '',
                lastDrawnId: null,
                recycles: 0,
                turns: 0,
                ...overrides,
        };
}

describe('pifeEngine', () => {
        describe('baralho e estado inicial', () => {
                it('monta as 52 cartas sem repetir', () => {
                        const deck = createPifeDeck();

                        expect(deck).toHaveLength(52);
                        expect(new Set(deck.map((item) => item.id)).size).toBe(52);
                        expect(SUITS.every((suit) => deck.some((item) => item.suit === suit))).toBe(true);
                });

                it('dá 9 cartas para cada lado e vira uma no descarte', () => {
                        const state = createInitialPifeState();

                        expect(state.playerHand).toHaveLength(PIFE_HAND_SIZE);
                        expect(state.botHand).toHaveLength(PIFE_HAND_SIZE);
                        expect(state.discard).toHaveLength(1);
                        expect(state.deck).toHaveLength(52 - PIFE_HAND_SIZE * 2 - 1);
                        expect(state.turn).toBe('PLAYER');
                        expect(state.phase).toBe('DRAW');
                });

                it('escreve o nome da carta com símbolo', () => {
                        expect(cardLabel(card(1, 'OUROS'))).toBe('A♦');
                        expect(cardLabel(card(13, 'PAUS'))).toBe('K♣');
                        expect(cardLabel(card(11, 'COPAS'))).toBe('J♥');
                        expect(cardLabel(card(7, 'ESPADAS'))).toBe('7♠');
                });
        });

        describe('isWinningHand e findCombos', () => {
                it('aceita mão de nove cartas com três combinações', () => {
                        expect(isWinningHand(winningHand())).toBe(true);
                        expect(findCombos(winningHand())).toHaveLength(PIFE_COMBOS_REQUIRED);
                });

                it('aceita sequências do mesmo naipe', () => {
                        const hand = [
                                card(1, 'OUROS'),
                                card(2, 'OUROS'),
                                card(3, 'OUROS'),
                                card(5, 'PAUS'),
                                card(6, 'PAUS'),
                                card(7, 'PAUS'),
                                card(10, 'COPAS'),
                                card(10, 'ESPADAS'),
                                card(10, 'OUROS'),
                        ];
                        const combos = findCombos(hand);

                        expect(combos).not.toBeNull();
                        expect(combos!.every((group) => group.length >= 3)).toBe(true);
                });

                it('recusa mão sem combinação e mão com tamanho errado', () => {
                        expect(isWinningHand(losingHand())).toBe(false);
                        expect(findCombos(losingHand())).toBeNull();
                        expect(isWinningHand(winningHand().slice(0, 8))).toBe(false);
                });
        });

        describe('handValue', () => {
                it('vale mais quanto mais a carta combina com o resto da mão', () => {
                        const hand = [card(5, 'OUROS'), card(5, 'ESPADAS'), card(5, 'COPAS'), card(13, 'PAUS')];

                        expect(handValue([card(5, 'OUROS')])).toBe(0);
                        expect(handValue(hand)).toBeGreaterThan(handValue([card(13, 'PAUS')]));
                });
        });

        describe('drawFromDeck', () => {
                it('compra do monte e espera o descarte', () => {
                        const state = drawFromDeck(table(), 'PLAYER');

                        expect(state.playerHand).toHaveLength(PIFE_HAND_SIZE + 1);
                        expect(state.deck).toHaveLength(1);
                        expect(state.phase).toBe('DISCARD');
                        expect(state.lastDrawnId).toBe('13-PAUS');
                        expect(state.turn).toBe('PLAYER');
                });

                it('recicla o descarte quando o monte acaba', () => {
                        const state = drawFromDeck(
                                table({ deck: [], discard: [card(2, 'PAUS'), card(3, 'PAUS'), card(9, 'PAUS')] }),
                                'PLAYER'
                        );

                        expect(state.recycles).toBe(1);
                        expect(state.discard).toHaveLength(1);
                        expect(state.discard[0].id).toBe('9-PAUS');
                });

                it('declara empate quando o monte acaba duas vezes', () => {
                        const state = drawFromDeck(
                                table({ deck: [], discard: [card(2, 'PAUS'), card(9, 'PAUS')], recycles: 1 }),
                                'PLAYER'
                        );

                        expect(state.winner).toBe('DRAW');
                        expect(state.winReason).toContain('empatada');
                });

                it('recusa compra fora da vez ou fora da fase de compra', () => {
                        const outOfTurn = table();
                        const discarding = table({ phase: 'DISCARD' });

                        expect(drawFromDeck(outOfTurn, 'BOT')).toBe(outOfTurn);
                        expect(drawFromDeck(discarding, 'PLAYER')).toBe(discarding);
                });
        });

        describe('takeFromDiscard', () => {
                it('pega a carta do topo do descarte', () => {
                        const state = takeFromDiscard(table(), 'PLAYER');

                        expect(state.playerHand.map((item) => item.id)).toContain('9-PAUS');
                        expect(state.discard).toEqual([]);
                        expect(state.phase).toBe('DISCARD');
                        expect(state.lastDrawnId).toBe('9-PAUS');
                });

                it('recusa com descarte vazio', () => {
                        const state = table({ discard: [] });

                        expect(takeFromDiscard(state, 'PLAYER')).toBe(state);
                });
        });

        describe('discardCard', () => {
                it('descarta, passa a vez e volta para a fase de compra', () => {
                        const state = discardCard(table({ phase: 'DISCARD' }), 'PLAYER', '1-OUROS');

                        expect(state.playerHand).toHaveLength(PIFE_HAND_SIZE - 1);
                        expect(state.discard.map((item) => item.id)).toContain('1-OUROS');
                        expect(state.turn).toBe('BOT');
                        expect(state.phase).toBe('DRAW');
                        expect(state.turns).toBe(1);
                        expect(state.winner).toBeNull();
                });

                it('anuncia a vitória de quem bate', () => {
                        const hand = [...winningHand(), card(9, 'PAUS')];
                        const state = discardCard(
                                table({ phase: 'DISCARD', playerHand: hand, lastDrawnId: '9-PAUS' }),
                                'PLAYER',
                                '9-PAUS'
                        );

                        expect(state.winner).toBe('PLAYER');
                        expect(state.playerWins).toBe(1);
                        expect(state.botWins).toBe(0);
                        expect(state.winReason).toContain('bateu');
                });

                it('empata ao chegar no limite de jogadas', () => {
                        const state = discardCard(
                                table({ phase: 'DISCARD', turns: PIFE_MAX_TURNS - 1 }),
                                'PLAYER',
                                '1-OUROS'
                        );

                        expect(state.winner).toBe('DRAW');
                        expect(state.turns).toBe(PIFE_MAX_TURNS);
                });

                it('recusa carta que não está na mão ou fora da fase', () => {
                        const state = table({ phase: 'DISCARD' });
                        const wrongPhase = table();

                        expect(discardCard(state, 'PLAYER', '99-PAUS')).toBe(state);
                        expect(discardCard(wrongPhase, 'PLAYER', '1-OUROS')).toBe(wrongPhase);
                });
        });

        describe('startNextHand', () => {
                it('distribui cartas novas mantendo o placar', () => {
                        const next = startNextHand({ ...table(), playerWins: 2, botWins: 1 });

                        expect(next.playerWins).toBe(2);
                        expect(next.botWins).toBe(1);
                        expect(next.playerHand).toHaveLength(PIFE_HAND_SIZE);
                        expect(next.phase).toBe('DRAW');
                        expect(next.winner).toBeNull();
                });
        });

        describe('bot', () => {
                it('pega o descarte quando ele encaixa de verdade', () => {
                        const state = table({
                                botHand: [card(5, 'OUROS'), card(5, 'ESPADAS'), card(9, 'COPAS')],
                                discard: [card(5, 'COPAS')],
                        });

                        expect(chooseBotDraw(state)).toBe('DISCARD');
                });

                it('compra do monte quando o descarte não ajuda', () => {
                        const state = table({
                                botHand: [card(1, 'OUROS'), card(6, 'PAUS'), card(11, 'COPAS')],
                                discard: [card(9, 'ESPADAS')],
                        });

                        expect(chooseBotDraw(state)).toBe('DECK');
                });

                it('nunca descarta a carta recém-comprada', () => {
                        const hand = [...winningHand(), card(13, 'PAUS')];
                        const state = table({ botHand: hand, lastDrawnId: '13-PAUS' });

                        expect(chooseBotDiscard(state)).not.toBe('13-PAUS');
                });

                it('descarta a carta solta, fora das combinações prontas', () => {
                        const state = table({
                                botHand: [
                                        card(5, 'OUROS'),
                                        card(5, 'ESPADAS'),
                                        card(5, 'COPAS'),
                                        card(9, 'PAUS'),
                                        card(13, 'OUROS'),
                                ],
                                lastDrawnId: '13-OUROS',
                        });

                        expect(chooseBotDiscard(state)).toBe('9-PAUS');
                });
        });
});
