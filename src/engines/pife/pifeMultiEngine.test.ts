import { PIFE_HAND_SIZE, PIFE_MAX_TURNS, PifeCard, PifeSuit } from './pifeEngine';
import {
        PifeMultiState,
        createPifeMultiState,
        discardCard,
        drawFromDeck,
        nextPifeSeat,
        startNextPifeHand,
        takeFromDiscard,
} from './pifeMultiEngine';

const card = (rank: number, suit: PifeSuit): PifeCard => ({ id: `${rank}-${suit}`, rank, suit });

/** Nove cartas em três trincas. */
function winningHand(): PifeCard[] {
        return [1, 2, 3].flatMap((rank) => [card(rank, 'OUROS'), card(rank, 'ESPADAS'), card(rank, 'COPAS')]);
}

/** Nove cartas sem combinação. */
function losingHand(): PifeCard[] {
        return [
                card(1, 'OUROS'),
                card(4, 'OUROS'),
                card(7, 'OUROS'),
                card(10, 'OUROS'),
                card(13, 'OUROS'),
                card(2, 'COPAS'),
                card(5, 'COPAS'),
                card(8, 'COPAS'),
                card(11, 'COPAS'),
        ];
}

function table(overrides: Partial<PifeMultiState> = {}): PifeMultiState {
        return {
                seats: ['P0', 'P1'],
                hands: { P0: losingHand(), P1: losingHand(), P2: [], P3: [] },
                wins: { P0: 0, P1: 0, P2: 0, P3: 0 },
                deck: [card(13, 'PAUS'), card(12, 'PAUS')],
                discard: [card(9, 'PAUS')],
                turn: 'P0',
                phase: 'DRAW',
                winner: null,
                winReason: '',
                lastAction: '',
                lastActor: null,
                recycles: 0,
                turns: 0,
                ...overrides,
        };
}

describe('pifeMultiEngine', () => {
        describe('createPifeMultiState', () => {
                it('distribui 9 cartas por assento e vira a próxima no descarte', () => {
                        const duo = createPifeMultiState(2);

                        expect(duo.seats).toEqual(['P0', 'P1']);
                        expect(duo.hands.P0).toHaveLength(PIFE_HAND_SIZE);
                        expect(duo.hands.P1).toHaveLength(PIFE_HAND_SIZE);
                        expect(duo.hands.P2).toEqual([]);
                        expect(duo.deck).toHaveLength(52 - PIFE_HAND_SIZE * 2 - 1);
                        expect(duo.discard).toHaveLength(1);
                        expect(duo.turn).toBe('P0');
                });

                it('com quatro assentos sobram menos cartas no monte', () => {
                        const quartet = createPifeMultiState(4);

                        expect(quartet.seats).toEqual(['P0', 'P1', 'P2', 'P3']);
                        expect(quartet.deck).toHaveLength(52 - PIFE_HAND_SIZE * 4 - 1);
                });

                it('limita a mesa entre dois e quatro jogadores', () => {
                        expect(createPifeMultiState(1).seats).toEqual(['P0', 'P1']);
                        expect(createPifeMultiState(9).seats).toHaveLength(4);
                });
        });

        describe('nextPifeSeat', () => {
                it('passa a vez e volta ao primeiro assento', () => {
                        expect(nextPifeSeat(createPifeMultiState(3), 'P0')).toBe('P1');
                        expect(nextPifeSeat(createPifeMultiState(3), 'P2')).toBe('P0');
                });
        });

        describe('compra', () => {
                it('compra do monte e espera o descarte', () => {
                        const state = drawFromDeck(table(), 'P0');

                        expect(state.hands.P0).toHaveLength(PIFE_HAND_SIZE + 1);
                        expect(state.deck).toHaveLength(1);
                        expect(state.phase).toBe('DISCARD');
                        expect(state.lastActor).toBe('P0');
                        expect(state.lastAction).toBe('comprou do monte.');
                });

                it('recicla o descarte quando o monte acaba', () => {
                        const state = drawFromDeck(
                                table({ deck: [], discard: [card(2, 'PAUS'), card(3, 'PAUS'), card(9, 'PAUS')] }),
                                'P0'
                        );

                        expect(state.recycles).toBe(1);
                        expect(state.discard[0].id).toBe('9-PAUS');
                        expect(state.hands.P0).toHaveLength(PIFE_HAND_SIZE + 1);
                });

                it('declara empate quando o monte acaba duas vezes', () => {
                        const state = drawFromDeck(
                                table({ deck: [], discard: [card(2, 'PAUS'), card(9, 'PAUS')], recycles: 1 }),
                                'P0'
                        );

                        expect(state.winner).toBe('DRAW');
                });

                it('pega o descarte mantendo o mesmo assento na vez', () => {
                        const state = takeFromDiscard(table(), 'P0');

                        expect(state.hands.P0.map((item) => item.id)).toContain('9-PAUS');
                        expect(state.discard).toEqual([]);
                        expect(state.phase).toBe('DISCARD');
                        expect(state.lastAction).toBe('pegou 9♣ do descarte.');
                });

                it('recusa fora da vez ou fora da fase de compra', () => {
                        const outOfTurn = table();
                        const discarding = table({ phase: 'DISCARD' });

                        expect(drawFromDeck(outOfTurn, 'P1')).toBe(outOfTurn);
                        expect(takeFromDiscard(discarding, 'P0')).toBe(discarding);
                });
        });

        describe('discardCard', () => {
                it('descarta, passa para o próximo assento e volta a comprar', () => {
                        const state = discardCard(table({ phase: 'DISCARD' }), 'P0', '1-OUROS');

                        expect(state.hands.P0).toHaveLength(PIFE_HAND_SIZE - 1);
                        expect(state.turn).toBe('P1');
                        expect(state.phase).toBe('DRAW');
                        expect(state.turns).toBe(1);
                        expect(state.lastActor).toBe('P0');
                        expect(state.winner).toBeNull();
                });

                it('anuncia quem bateu e soma a vitória daquele assento', () => {
                        const hand = [...winningHand(), card(9, 'PAUS')];
                        const state = discardCard(table({ phase: 'DISCARD', hands: { P0: hand, P1: [], P2: [], P3: [] } }), 'P0', '9-PAUS');

                        expect(state.winner).toBe('P0');
                        expect(state.wins.P0).toBe(1);
                        expect(state.winReason).toContain('bateu');
                });

                it('empata ao chegar no limite de jogadas', () => {
                        const state = discardCard(
                                table({ phase: 'DISCARD', turns: PIFE_MAX_TURNS - 1 }),
                                'P0',
                                '1-OUROS'
                        );

                        expect(state.winner).toBe('DRAW');
                        expect(state.turns).toBe(PIFE_MAX_TURNS);
                });

                it('recusa carta fora da mão e jogada fora da fase', () => {
                        const state = table({ phase: 'DISCARD' });
                        const wrongPhase = table();

                        expect(discardCard(state, 'P0', '99-PAUS')).toBe(state);
                        expect(discardCard(wrongPhase, 'P0', '1-OUROS')).toBe(wrongPhase);
                });
        });

        describe('startNextPifeHand', () => {
                it('distribui cartas novas mantendo as vitórias', () => {
                        const next = startNextPifeHand({
                                ...table(),
                                wins: { P0: 2, P1: 1, P2: 0, P3: 0 },
                        });

                        expect(next.wins).toEqual({ P0: 2, P1: 1, P2: 0, P3: 0 });
                        expect(next.hands.P0).toHaveLength(PIFE_HAND_SIZE);
                        expect(next.phase).toBe('DRAW');
                        expect(next.winner).toBeNull();
                });
        });
});
